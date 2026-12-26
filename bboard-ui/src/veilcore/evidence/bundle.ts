// The evidence bundle: one .zip a holder downloads from the plant page, with everything
// anyone needs to check the record's date without VeilCore (docs/evidence-bundle.md).
//
//   gatherEvidence   what the registry has: GET /records/:id/evidence (one call, holder key),
//                    or, from a registry without it, the public /proof, /attestations and
//                    .ots routes. Nothing from it is taken on trust: the proof is checked
//                    against the record here, and the bundle's own page checks it again.
//   buildEvidence    evidence.json: the sealed fields exactly as fingerprinted, the proof,
//                    the batch, what to look up, the lab report pairing, lab signatures,
//                    and (only if the holder ticks it) the record's key.
//   withBitcoinHeaders  the stamped Bitcoin block's header and those linking it to a checkpoint
//                    this release pins, from two block explorers that must agree, checked here
//                    (bitcoin/stamp-check.ts). Best effort: without them the bundle is as before.
//   bundleFiles      every file in the zip, README.txt and verify.html included.
//
// The lab report file goes in only if the holder ticks it and picks the file, and only if
// it is the file saved to this plant. The key goes in only if the holder ticks it: with it,
// anyone can tie the record to its key on the network.
// SPDX-License-Identifier: Apache-2.0

import { zipSync, strToU8 } from 'fflate';
import { timestampTokenBytes, verifyAttestation, verifyRetraction } from 'veilcore-records';
import { TSA_PINS, pinnedToken } from '../instant-stamp';
import type { TsaPin } from '../../../../scripts/tsa-signer.mjs';
import {
  DATE_RULE_WORDS,
  LEFT_OUT_WORDS,
  NOT_COMPARED_WORDS,
  TOKEN_ONLY_WORDS,
  disagreeWords,
  dateRule,
} from '../date-rule';
import type { InclusionProof, SignedAttestation, Retraction } from 'veilcore-records';
import type { StrainRecord } from '../records';
import type { RecordKeys } from '../record-keys';
import {
  canonicalise,
  committedRecordFields,
  contentHashOf,
  fingerprintRecord,
  pairingFingerprintOfSha,
} from '../commitment';
import { bindingForSecret, isHex64, KEY_BOUND_ALGORITHM } from '../key-binding';
import { dnaBindingOf } from '../dna-link';
import { LAB_SALT_PARAM, isBoundLabDocument, labLinkParams, signsReport } from '../lab-doc';
import { checkProof } from '../proofs';
import { txKey } from '../stamps';
import { holderKeyIfAny } from '../holder';
import { isDemoLabKey } from '../demo-lab';
import { custodyView } from '../custody';
import { receiptCovers, sentByMe, type SentTransfer } from '../transfers';
import { isObject, isString, isNumber, readJson } from '../json';
import { batchIdOrNone, batchIdWords, isBatchId } from '../batch-id-rule';
import { anchorInForm, isInstant, isTsaUrl } from '../anchor-form';
import { PREPROD_PINNED, pinnedAt } from '../../../../api/src/pinned-contracts';
import { DOCS, DOCS_COMMIT, DOCS_VERSION, REPO_VIEW } from '../docs';
import { verifyPageHtml, SDK_VERSION } from './verify-page';
import type { BundleHeaders } from '../bitcoin/stamp-check';
import { EXAMINER_FILE, examinerSummaryHtml } from './examiner';
import { DECLARATION_FILE, declarationText } from './declaration';
import {
  anchorLookup,
  bitcoinSteps,
  midnightSteps,
  networkWords,
  oneLine,
  sealedNameOf,
  subjectOf,
  type Subject,
  tsaSteps,
  utcWords,
  wrap,
  UNCONFIRMED_WORDS,
  DISAGREE_WORDS,
  TWO_TX_WORDS,
  reporterWords,
} from './words';
import { enT, forKind } from '../../i18n/translate';
import { isAnimal } from '../animal-profile';
import { isStrain } from '../strain-profile';
import { dnaTieMeaning, dnaTieSentence, isTied, type DnaTie } from '../dna-tie';

export { anchorLookup, bitcoinSteps, midnightSteps } from './words';
export type { AnchorLookup } from './words';

const BASE = import.meta.env.VITE_API_BASE ?? '';

export const EVIDENCE_FORMAT = 'veilcore-evidence-bundle/v1';
/** Where the lab report file goes, when the holder includes it: nothing else is in there. */
export const LAB_FILE_DIR = 'lab/report';
/** Where a document record's own files go, when the holder includes them. */
export const DOCUMENT_FILE_DIR = 'document/files';
const CONTENT_ALGORITHM = 'sha256/canonical-json/v1';
/** The OpenTimestamps file header: anything else from a registry is left out, not shipped. */
const OTS_MAGIC = '\x00OpenTimestamps\x00\x00Proof\x00';

// ---- what the registry has -----------------------------------------------------------

export type BatchFacts = {
  readonly batchId: string;
  readonly root: string;
  readonly sealedAt?: string;
  readonly recordCount?: number;
  readonly anchor: Record<string, unknown> | null;
  /** Anchors the batch had before its current one. null: this registry didn't say. */
  readonly earlierAnchors: Record<string, unknown>[] | null;
  readonly opentimestamps: {
    readonly available: boolean;
    readonly status: string;
    readonly bitcoinBlockHeight?: number;
    readonly bitcoinBlockTime?: string;
    readonly calendars?: string[];
    readonly file?: string;
    /** proof/bitcoin-headers.json, when the bundle carries the stamped block's headers. */
    readonly headersFile?: string;
    /**
     * The stamped block's time, read from its header once the headers were checked here against
     * the stamp file and linked to a pinned checkpoint (withBitcoinHeaders): the same time
     * verify.html reads from proof/bitcoin-headers.json. Unlike bitcoinBlockTime, not the
     * registry's word. The only date a token is ranked against (date-rule.ts).
     */
    readonly checkedBlockTime?: string;
  };
  /**
   * An RFC 3161 timestamp on the batch root from a Time Stamping Authority (registry
   * lineage/tsa.mjs). Kept only when the token checks here against the root and is signed by a
   * timestamp authority this site pins, within that pin's dates; genTime and signer are read from
   * the token itself, tsa and qualified are what the registry said.
   */
  readonly rfc3161: {
    readonly available: boolean;
    readonly genTime?: string;
    readonly signer?: string;
    readonly tsa?: string;
    readonly qualified?: { readonly scheme: string; readonly trustedList?: string };
    /** The token was asked for well after sealing (registry: over two hours), so its time is later. */
    readonly requestedAfterSeal?: boolean;
    readonly file?: string;
    /**
     * The registry gave a token that doesn't check here (against the root, and against the
     * timestamp authorities this site pins, within their dates), so it is not in the bundle.
     */
    readonly leftOut?: boolean;
  };
};

export type Gathered = {
  /**
   * Where it came from: the one-call evidence route, the older public routes, or, with the
   * registry out of reach, `this-device` (what the registry gave this browser before, stamps.ts)
   * or `backup-file` (read straight from a backup file the holder picked, not confirmed with the
   * registry: every page of the bundle says so).
   */
  readonly source: 'evidence-route' | 'public-routes' | 'this-device' | 'backup-file';
  /** This registry's own clock: when it first saw this record's content. */
  readonly registryFirstSeen: string | null;
  /** The inclusion proof, checked here against the record. */
  readonly proof: InclusionProof | null;
  /** The registry gave a proof that didn't check against this record; it was left out. */
  readonly proofRefused: boolean;
  readonly batch: BatchFacts | null;
  /** The batch's .ots file. */
  readonly ots: Uint8Array | null;
  /** The batch root's RFC 3161 token (DER), checked against the root. */
  readonly tst: Uint8Array | null;
  /** Lab signatures (attestations) about the record's proof code, as served. */
  readonly attestations: Record<string, unknown>[];
  /** The stamped block's headers, checked here (withBitcoinHeaders); none when they couldn't be. */
  readonly bitcoinHeaders?: BundleHeaders | null;
  /** Source `backup-file`: each root the file gives for the record, on its own (stamps.ts evidenceFromFile). */
  readonly fileRoots?: readonly import('../stamps').FileEvidence[];
  /** Roots the registry gave this browser for the same batch that the file doesn't give. */
  readonly registryRoots?: readonly string[];
  /**
   * Rule A (stamps.ts keptFirst): the batch anchor is the first main-network one this browser
   * kept for the root. `registryNow` is what the registry names today when that differs (null:
   * none); `laterAnchors`, the other transactions it gave this browser for the root since.
   */
  readonly registryNow?: Record<string, unknown> | null;
  readonly laterAnchors?: readonly Record<string, unknown>[];
  /** Rule A for roots: the registry now gives another root for the record (and this transaction, null: none). */
  readonly registryRoot?: {
    readonly root: string;
    readonly batchId?: string;
    readonly anchor: Record<string, unknown> | null;
  };
  /** Other roots the registry gave this browser for the record before, set aside (stamps.ts keptFirst). */
  readonly asideRoots?: readonly {
    readonly root: string;
    readonly batchId?: string;
    readonly anchor: Record<string, unknown> | null;
  }[];
  /** Another contract the registry reports now for the kept transaction (stamps.ts keptFirst). */
  readonly nowContract?: string;
};

const base64ToBytes = (b64: string): Uint8Array | null => {
  try {
    const bin = atob(b64);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
};

const looksLikeOts = (b: Uint8Array | null): b is Uint8Array =>
  !!b && b.length > OTS_MAGIC.length && String.fromCharCode(...b.subarray(0, OTS_MAGIC.length)) === OTS_MAGIC;

/** An anchor in the registry's form (anchor-form.ts), or null: one in any other form is never printed. */
const anchorObject = (v: unknown): Record<string, unknown> | null => anchorInForm(v);

/**
 * The registry's answer, held to the record: the proof must be about this fingerprint and
 * fold to its root; the batch must be the proof's batch with the proof's root.
 */
export const reconcile = async (
  fingerprint: string,
  raw: {
    source: Gathered['source'];
    registryFirstSeen?: unknown;
    proof?: unknown;
    batch?: unknown;
    ots?: Uint8Array | null;
    attestations?: unknown;
  },
  pins: readonly TsaPin[] = TSA_PINS,
): Promise<Gathered> => {
  let tst: Uint8Array | null = null;
  const state =
    raw.proof === null || raw.proof === undefined
      ? { status: 'none' as const }
      : await checkProof(fingerprint, raw.proof);
  const proof = state.status === 'none' ? null : state.proof;
  let batch: BatchFacts | null = null;
  if (proof) {
    const b = isObject(raw.batch) ? raw.batch : null;
    // The proof's batch id is "" when the registry's isn't in its form (checkProof): the batch's is held the same way.
    const sameBatch = !!b && batchIdOrNone(b.batchId) === proof.batchId && b.root === proof.root;
    const ots = sameBatch && isObject(b.opentimestamps) ? b.opentimestamps : null;
    const proofOts = Array.isArray((proof as unknown as Record<string, unknown>).anchors)
      ? ((proof as unknown as Record<string, unknown>).anchors as unknown[]).find(
          (a) => isObject(a) && a.kind === 'opentimestamps',
        )
      : undefined;
    const otsFacts = ots ?? (isObject(proofOts) ? { available: true, ...proofOts } : null);
    const otsOk = looksLikeOts(raw.ots ?? null);
    // The RFC 3161 token: from the batch facts, or the proof's anchors (older route).
    const proofTsa = Array.isArray((proof as unknown as Record<string, unknown>).anchors)
      ? ((proof as unknown as Record<string, unknown>).anchors as unknown[]).find(
          (a) => isObject(a) && a.kind === 'rfc3161',
        )
      : undefined;
    const tsaFacts =
      (sameBatch && isObject(b.rfc3161) && isString(b.rfc3161.token) ? b.rfc3161 : null) ??
      (isObject(proofTsa) && isString(proofTsa.token) ? proofTsa : null);
    let rfc3161: BatchFacts['rfc3161'] = { available: false };
    if (tsaFacts) {
      // Checked against the timestamp authorities this site pins, within each pin's dates
      // (instant-stamp.ts pinnedToken), not on its signature alone: a registry that lied could
      // otherwise put in a token signed by a certificate of its own making, named after any
      // authority, with any time (RSA review, 29 Nov 2026, F3). One that doesn't check is left
      // out, and README.txt and verify.html say so.
      const bytes = timestampTokenBytes(tsaFacts.token as string);
      const rootBytes = Uint8Array.from(proof.root.match(/../g) ?? [], (x) => parseInt(x, 16));
      const v = bytes ? await pinnedToken(bytes, rootBytes, pins) : null;
      if (!bytes || !v) rfc3161 = { available: false, leftOut: true };
      if (bytes && v) {
        tst = bytes;
        const q = isObject(tsaFacts.qualified) && isString(tsaFacts.qualified.scheme) ? tsaFacts.qualified : null;
        rfc3161 = {
          available: true,
          genTime: v.genTime,
          ...(v.signer ? { signer: v.signer } : {}),
          ...(isTsaUrl(tsaFacts.tsa) ? { tsa: tsaFacts.tsa } : {}),
          ...(tsaFacts.requestedAfterSeal === true ? { requestedAfterSeal: true } : {}),
          ...(q
            ? {
                qualified: {
                  scheme: q.scheme as string,
                  ...(isString(q.trustedList) ? { trustedList: q.trustedList } : {}),
                },
              }
            : {}),
          file: 'proof/root.tst',
        };
      }
    }
    batch = {
      batchId: proof.batchId,
      root: proof.root,
      // Times the registry gives are held to its form (anchor-form.ts isInstant): never printed otherwise.
      ...(sameBatch && isInstant(b.sealedAt)
        ? { sealedAt: b.sealedAt }
        : isInstant(proof.sealedAt)
          ? { sealedAt: proof.sealedAt }
          : {}),
      ...(sameBatch && isNumber(b.recordCount) ? { recordCount: b.recordCount } : {}),
      anchor: (sameBatch ? anchorObject(b.anchor) : null) ?? anchorObject(proof.anchor),
      earlierAnchors:
        sameBatch && Array.isArray(b.earlierAnchors)
          ? b.earlierAnchors.filter((a): a is Record<string, unknown> => anchorObject(a) !== null)
          : null,
      opentimestamps: {
        available: otsOk,
        status: otsFacts && otsFacts.status === 'bitcoin' ? 'bitcoin' : otsFacts && otsOk ? 'pending' : 'none',
        ...(otsFacts && isNumber(otsFacts.bitcoinBlockHeight)
          ? { bitcoinBlockHeight: otsFacts.bitcoinBlockHeight }
          : {}),
        ...(otsFacts && isInstant(otsFacts.bitcoinBlockTime) ? { bitcoinBlockTime: otsFacts.bitcoinBlockTime } : {}),
        ...(otsFacts && Array.isArray(otsFacts.calendars) ? { calendars: otsFacts.calendars.filter(isString) } : {}),
        ...(otsOk ? { file: 'proof/root.bin.ots' } : {}),
      },
      rfc3161,
    };
  }
  const attestations = (Array.isArray(raw.attestations) ? raw.attestations : []).filter(
    (a): a is Record<string, unknown> => isObject(a) && a.subjectCommitment === fingerprint,
  );
  return {
    source: raw.source,
    registryFirstSeen: isInstant(raw.registryFirstSeen) ? raw.registryFirstSeen : null,
    proof,
    proofRefused: raw.proof !== null && raw.proof !== undefined && proof === null,
    batch,
    ots: proof && looksLikeOts(raw.ots ?? null) ? (raw.ots as Uint8Array) : null,
    tst,
    attestations,
  };
};

const unreachable = 'Couldn’t reach VeilCore. Check your connection and try again.';
/** What gatherEvidence says when the registry can't be reached (the dialog then offers the backup file). */
export const UNREACHABLE = unreachable;
/** A backup file with no date proof for the record that checks. */
export const NOTHING_IN_FILE = 'That backup file has no date proofs for this record.';

/** From a registry without /records/:id/evidence: the public routes, one at a time. */
const fromPublicRoutes = async (fingerprint: string, fetcher: typeof fetch): Promise<Gathered | { error: string }> => {
  try {
    const p = await fetcher(`${BASE}/proof/${encodeURIComponent(fingerprint)}`, { cache: 'no-store' });
    // Only the registry's 404 says "not in a batch"; any other failure is a lookup that failed,
    // never written down as undated (the kept copy is used instead, as when it can't be reached).
    if (!p.ok && p.status !== 404) return { error: unreachable };
    const proof = p.ok ? await readJson(p) : null;
    const a = await fetcher(`${BASE}/attestations/subject/${encodeURIComponent(fingerprint)}?limit=100`, {
      cache: 'no-store',
    });
    const body = a.ok ? await readJson(a) : null;
    let ots: Uint8Array | null = null;
    if (isObject(proof) && isString(proof.batchId)) {
      const hasOts =
        Array.isArray(proof.anchors) && proof.anchors.some((x) => isObject(x) && x.kind === 'opentimestamps');
      if (hasOts) {
        const o = await fetcher(`${BASE}/batches/${encodeURIComponent(proof.batchId)}/root.bin.ots`, {
          cache: 'no-store',
        });
        if (o.ok) ots = new Uint8Array(await o.arrayBuffer());
      }
    }
    return reconcile(fingerprint, {
      source: 'public-routes',
      proof,
      ots,
      attestations: isObject(body) ? body.attestations : [],
    });
  } catch {
    return { error: unreachable };
  }
};

/**
 * With the registry out of reach: the inclusion proof, the Bitcoin stamp file and the batch's
 * RFC 3161 token the registry gave this browser before (stamps.ts), held to the record exactly as
 * the registry's answer is. Lab signatures served by the registry aren't kept here. With `online`,
 * the registry's answer now (rule A, another root): its source, first-seen time and lab signatures.
 */
const fromThisDevice = async (fingerprint: string, online?: Gathered): Promise<Gathered | null> => {
  try {
    const stamps = await import('../stamps');
    const kept = await stamps.keptEvidence(fingerprint);
    if (!kept) return null;
    const g = await reconcile(fingerprint, {
      ...kept,
      source: online?.source ?? 'this-device',
      registryFirstSeen: online?.registryFirstSeen,
      attestations: online?.attestations ?? [],
    });
    const k = g.proof ? stamps.keptFirst(fingerprint, g.proof) : null;
    const later = k?.later ?? [];
    // With `online`, the caller names the roots set aside (they leave out the registry's answer now).
    const aside = online ? [] : (k?.asideRoots ?? []);
    return g.proof
      ? { ...g, ...(later.length ? { laterAnchors: later } : {}), ...(aside.length ? { asideRoots: aside } : {}) }
      : null;
  } catch {
    return null;
  }
};

/**
 * Straight from a backup file the holder picked (read in memory, nothing stored): each root it
 * gives for the record, side by side, none taken as the record's proof. Null when it has none
 * that checks.
 */
export const gatherFromFile = async (
  record: Pick<StrainRecord, 'recordFingerprint'>,
  file: import('../stamps').BackupFileStamps,
): Promise<Gathered | null> => {
  if (!isHex64(record.recordFingerprint)) return null;
  const got = await (await import('../stamps')).evidenceFromFile(record.recordFingerprint, file);
  if (got.roots.length === 0) return null;
  return {
    source: 'backup-file',
    registryFirstSeen: null,
    proof: null,
    proofRefused: false,
    batch: null,
    ots: null,
    tst: null,
    attestations: [],
    fileRoots: got.roots,
    ...(got.registryRoots.length ? { registryRoots: got.registryRoots } : {}),
  };
};

/** Everything the registry has for this record, checked against it; what this browser kept when it can't be reached. */
export const gatherEvidence = async (
  record: Pick<StrainRecord, 'id' | 'recordFingerprint'>,
  fetcher: typeof fetch = fetch,
): Promise<Gathered | { error: string }> => {
  const got = await fromRegistry(record, fetcher);
  if ('error' in got && got.error === unreachable && isHex64(record.recordFingerprint))
    return (await fromThisDevice(record.recordFingerprint)) ?? got;
  if (!('error' in got) && got.proof && got.batch && isHex64(record.recordFingerprint)) {
    // Rule A: built on the main-network proof this browser kept first for this record, whatever
    // the registry names now; every page adds what the registry says, when it differs.
    const k = (await import('../stamps')).keptFirst(record.recordFingerprint, got.proof, got.batch);
    if (k?.otherRoot) {
      const g = await fromThisDevice(record.recordFingerprint, got);
      return g ? { ...g, registryRoot: k.otherRoot, ...(k.asideRoots ? { asideRoots: k.asideRoots } : {}) } : got;
    }
    if (k)
      return {
        ...got,
        proof: k.proof,
        batch: { ...got.batch, anchor: k.anchor },
        ...(k.now !== undefined ? { registryNow: k.now } : {}),
        ...(k.later.length ? { laterAnchors: k.later } : {}),
        ...(k.asideRoots ? { asideRoots: k.asideRoots } : {}),
        ...(k.nowContract ? { nowContract: k.nowContract } : {}),
      };
  }
  return got;
};

const fromRegistry = async (
  record: Pick<StrainRecord, 'id' | 'recordFingerprint'>,
  fetcher: typeof fetch,
): Promise<Gathered | { error: string }> => {
  const fingerprint = record.recordFingerprint;
  if (!isHex64(fingerprint)) return { error: 'This record isn’t sealed yet, so there is nothing to check.' };
  const key = holderKeyIfAny();
  if (key) {
    let res: Response;
    try {
      res = await fetcher(`${BASE}/records/${encodeURIComponent(record.id)}/evidence`, {
        headers: { 'x-holder-key': key },
        cache: 'no-store',
      });
    } catch {
      return { error: unreachable };
    }
    if (res.status === 429) return { error: 'Downloads are limited to a few a minute. Try again in a minute.' };
    if (res.ok) {
      const body = await readJson(res).catch(() => undefined);
      if (isObject(body) && body.format === 'veilcore-record-evidence/v1') {
        const otsB64 =
          isObject(body.batch) && isObject(body.batch.opentimestamps) ? body.batch.opentimestamps.ots : null;
        return reconcile(fingerprint, {
          source: 'evidence-route',
          registryFirstSeen: body.registryFirstSeen,
          proof: body.proof,
          batch: body.batch,
          ots: isString(otsB64) ? base64ToBytes(otsB64) : null,
          attestations: body.attestations,
        });
      }
    }
    // A registry from before the evidence route (404), or a record it doesn't hold under
    // this key: the public routes have the same proof and signatures.
  }
  return fromPublicRoutes(fingerprint, fetcher);
};

/** Where the bundle keeps the stamped Bitcoin block's headers. */
export const BITCOIN_HEADERS_FILE = 'proof/bitcoin-headers.json';

/**
 * The stamped Bitcoin block's header and the headers linking it to a checkpoint this release
 * pins, checked here against the stamp file before they go in: from two block explorers that
 * must agree (bitcoin/stamp-check.ts). Only a check that links the block goes in; anything
 * else (pending, too far, unreachable, a failed check) leaves the bundle as it was, and
 * verify.html says it has no headers. At most `timeoutMs` (default 20 s).
 */
export const withBitcoinHeaders = async (
  gathered: Gathered,
  opts: { readonly fetchImpl?: typeof fetch; readonly timeoutMs?: number } = {},
): Promise<Gathered> => {
  const b = gathered.batch;
  if (!gathered.ots || !gathered.proof || !b || b.opentimestamps.status !== 'bitcoin') return gathered;
  // One deadline for the whole check: at it every request still open is aborted.
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), opts.timeoutMs ?? 20_000);
  const base = opts.fetchImpl ?? fetch;
  const fetchImpl = ((url: RequestInfo | URL, init?: RequestInit) =>
    base(url, {
      ...init,
      signal: init?.signal ? AbortSignal.any([init.signal, stop.signal]) : stop.signal,
    })) as typeof fetch;
  try {
    const { checkStamp, bundleHeaders } = await import('../bitcoin/stamp-check');
    const timeout = new Promise<null>((r) => stop.signal.addEventListener('abort', () => r(null)));
    const check = await Promise.race([checkStamp(gathered.proof.root, gathered.ots, { fetchImpl }), timeout]);
    const headers = check ? bundleHeaders(check) : null;
    if (!headers || !check || check.status !== 'linked') return gathered;
    const checkedBlockTime = new Date(check.time * 1000).toISOString();
    return {
      ...gathered,
      bitcoinHeaders: headers,
      batch: {
        ...b,
        opentimestamps: {
          ...b.opentimestamps,
          headersFile: BITCOIN_HEADERS_FILE,
          ...(Number.isFinite(check.time) ? { checkedBlockTime } : {}),
        },
      },
    };
  } catch {
    return gathered;
  } finally {
    clearTimeout(timer);
  }
};

// ---- the bundle's contents -------------------------------------------------------------

export type EvidenceOptions = {
  /** Put the record's key in: lets anyone tie the record to its key on the network. */
  readonly includeKey: boolean;
  /** The lab report file, when the holder ticks it and picks it. Checked before it goes in. */
  readonly labFile?: { readonly name: string; readonly bytes: Uint8Array };
  /**
   * A document record's own files, when the holder picks them to go in (document-profile.ts).
   * Each must be byte for byte one of the files the record sealed, or nothing is downloaded.
   */
  readonly documentFiles?: readonly { readonly name: string; readonly bytes: Uint8Array }[];
  /**
   * Ask two block explorers for the stamped block's headers so verify.html can check the Bitcoin
   * stamp offline (withBitcoinHeaders). Only when the holder ticks it: it tells those sites the
   * holder's internet address and the batch's block.
   */
  readonly bitcoinHeaders?: boolean;
  /** For tests: when the bundle was made. */
  readonly now?: Date;
  /**
   * Make it straight from this backup file's date proofs (read in memory, nothing stored), not
   * from the registry: every page says so (gatherFromFile).
   */
  readonly fromBackupFile?: import('../stamps').BackupFileStamps;
  /**
   * The holder's sent deliveries (transfers.ts sentByMe), for the sample details on this
   * plant's deliveries. downloadEvidenceBundle reads them; absent, the bundle has none.
   */
  readonly deliveries?: readonly SentTransfer[];
  /**
   * The id of the record that dates the DNA report saved to this plant ("Date this DNA
   * report"), when there is one. README.txt says so; that record has its own bundle.
   */
  readonly dnaReportDatedBy?: string;
  /**
   * How many of this record's linked parents are the holder's own records locked in this
   * browser (sealed with a vault key it doesn't have). README.txt says they are left out.
   */
  readonly lockedParents?: number;
};

/** How many of a record's linked parents are locked here (records.ts lockedRecords ids). */
export const lockedParentsOf = (record: StrainRecord, locked: ReadonlySet<string>): number =>
  new Set((record.parents ?? []).map((p) => p.recordId).filter((id): id is string => !!id && locked.has(id))).size;

/** One delivery's sample details, as the breeder and the lab each wrote them. */
export type CustodyEntry = {
  readonly transferId: string;
  /**
   * Whether the lab code was used (the registry's claimed_at). Absent in bundles made before
   * it was kept; false: nobody used the code, so no lab received anything through it.
   */
  readonly received?: boolean;
  /** The lab's receipt signature tied to this delivery, if any. */
  readonly receiptAttestationId: string | null;
  /**
   * Whether the receipt's signature covers these details, worked out in the holder's browser
   * (custody.ts custodyView): `covered`, `changed` (the lab changed them after signing),
   * `not-covered` (a receipt from before sample details), or `unsigned` (no receipt
   * signature that checks, and isn't withdrawn, is in this bundle).
   */
  readonly covered: 'covered' | 'changed' | 'not-covered' | 'unsigned';
  /** What the breeder wrote when making the lab code. */
  readonly sample: Readonly<Record<string, string>>;
  /** What the lab wrote on arrival. */
  readonly arrival: Readonly<Record<string, string>>;
  /** Where the two differ, one plain line each. */
  readonly differences: readonly string[];
  /**
   * Sample details sealed with the delivery's offer key (CONTRACT.md #27): the salt the
   * breeder sealed with them, so anyone can recompute the receipt's `_sc2_` digest:
   * SHA-256 of the canonical JSON of { format: "veilcore/sample-custody/v2", transferId,
   * salt, sample, arrival }. Absent for a delivery made before they were sealed (`_sc1_`).
   */
  readonly salt?: string;
  readonly format?: 'veilcore/sample-custody/v2';
  /** Sealed, and the holder's browser had no key to open them: nothing of them is in the bundle. */
  readonly locked?: boolean;
};

export type Evidence = {
  readonly format: typeof EVIDENCE_FORMAT;
  readonly createdAt: string;
  readonly madeBy: string;
  readonly spec: {
    /** The spec's own version line. */
    readonly version: string;
    /** The SDK release and commit the site's copy of the spec came from. */
    readonly sdkVersion: string;
    readonly sdkCommit: string;
    readonly canonicalisationFrom: string;
  };
  readonly record: {
    readonly id: string;
    readonly fingerprint: string;
    readonly fingerprintAlgorithm: string;
    readonly sealedFields: Record<string, unknown>;
    /** The exact text whose SHA-256 is the content hash: record/sealed-fields.canonical.json. */
    readonly canonical: string;
    readonly contentHash: string;
    /** When the holder's device sealed it, by that device's clock: the holder's own statement. */
    readonly sealedAtDeviceClock: string;
  };
  readonly registry: {
    readonly firstSeen: string | null;
    readonly source: Gathered['source'];
    readonly note: string;
    /**
     * Source `backup-file`: each root the backup file gives for the record, each in its own
     * folder, none ranked first, none confirmed. `ots` is the stamp file, base64, for verify.html.
     */
    readonly fileRoots?: readonly FileRootFacts[];
    /** Roots VeilCore's registry gave this browser for the same batch that the file doesn't give. */
    readonly registryRoots?: readonly string[];
    /** Gathered.registryNow: what the registry names today, when it isn't `batch.anchor` (rule A). */
    readonly registryNow?: Record<string, unknown> | null;
    /** Gathered.laterAnchors: other transactions the registry gave the holder's browser for this root. */
    readonly laterAnchors?: readonly Record<string, unknown>[];
    /** Gathered.registryRoot: another root the registry gives for the record now (rule A). */
    readonly registryRoot?: {
      readonly root: string;
      readonly batchId?: string;
      readonly anchor: Record<string, unknown> | null;
    };
    /** Gathered.asideRoots: other roots the registry gave the holder's browser before, set aside. */
    readonly asideRoots?: readonly {
      readonly root: string;
      readonly batchId?: string;
      readonly anchor: Record<string, unknown> | null;
    }[];
    /** Gathered.nowContract: another contract the registry reports now for the transaction described. */
    readonly nowContract?: string;
  };
  readonly proof: InclusionProof | null;
  readonly batch: BatchFacts | null;
  readonly labReport: {
    readonly pairingFingerprint: string;
    readonly fileSha256?: string;
    readonly fileName?: string;
    readonly pairedAt?: string;
    readonly fileIncluded?: string;
    /**
     * What a check link shows of it (round 5, CONTRACT.md #29): the registry publishes only
     * H("veilcore:v1:dnapair", the file's SHA-256, the record's proof code, pairSalt), never
     * the SHA-256. pairSalt is the record's own, in the holder's check link after #ds=.
     */
    readonly pairSalt?: string;
    readonly pairBinding?: string;
    /**
     * The lab report salt (round 6, CONTRACT.md #34; lab-doc.ts): a lab signed this report
     * bound with it, so the examiner can make the signed code again from the file's SHA-256
     * and the proof code. Only the sender and the lab hold it otherwise.
     */
    readonly labSalt?: string;
  } | null;
  readonly signatures: Record<string, unknown>[];
  /**
   * The sample details on the holder's deliveries of this plant that a lab signed a receipt
   * for, and whether the receipt covers them (custody.ts custodyView). Only in bundles made
   * where the holder's deliveries could be read; absent otherwise.
   */
  readonly custody?: readonly CustodyEntry[];
  /** A document record's files copied into the bundle, each checked against the seal. */
  readonly documentFiles?: readonly { readonly path: string; readonly sha256: string; readonly sealedName: string }[];
  readonly key: {
    readonly identity: string;
    readonly keySalt: string;
    readonly keyBinding: string;
    readonly contentHash: string;
    /** The key's own date stamp: dates the key, not the record (SPEC 3.6.1). */
    readonly keyStamp?: {
      readonly network: string;
      readonly contractAddress: string;
      readonly txHash: string;
      readonly blockHeight: number;
      readonly anchoredAt?: string;
    };
  } | null;
};

const iso = (ms: number): string => new Date(ms).toISOString();

/** "Version 0.1 - August 2026, revised 14 October 2026 (...)": the spec's own line. */
export const specVersionLine = (spec: string = DOCS.spec.md): string =>
  spec
    .split('\n')
    .find((l) => /^Version /.test(l))
    ?.trim() ?? `the spec in VeilCore SDK ${DOCS_VERSION}`;
const hexOf = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
/** The picked file with this SHA-256, if any. */
const findBytes = async (
  picked: readonly { readonly bytes: Uint8Array }[],
  sha: string,
): Promise<Uint8Array | undefined> => {
  for (const p of picked) if ((await sha256OfBytes(p.bytes)) === sha) return p.bytes;
  return undefined;
};

const sha256OfBytes = async (bytes: Uint8Array): Promise<string> =>
  hexOf(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource)));

/** A file name safe in any zip tool and file system. */
export const safeFileName = (name: string): string => {
  const cleaned = name
    .replace(/[\\/]/g, '-')
    .replace(/[^A-Za-z0-9 ._()-]/g, '')
    .replace(/ {2,}/g, ' ')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120)
    .trim();
  return cleaned || 'lab-report.bin';
};

/**
 * A document file's name in the zip: the sealed name, kept readable in any language
 * ("Resolución 41.pdf", "契約書.pdf"), but never a path, a hidden file or a control character.
 * zipSync marks non-ASCII names as UTF-8, so zip tools show them as written.
 */
export const documentFileName = (name: string): string => {
  const ext = /\.([A-Za-z0-9]{1,8})$/.exec(name)?.[1]?.toLowerCase();
  const clean = (v: string) =>
    v
      .normalize('NFC')
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/[^\p{L}\p{M}\p{N} ._()\-,'&+]/gu, '')
      .replace(/ {2,}/g, ' ')
      .replace(/^[.\s]+/, '')
      .replace(/[.\s]+$/, '')
      .trim();
  let stem = clean(ext ? name.slice(0, -(ext.length + 1)) : name);
  // Windows can't make a file called CON, NUL, COM1 and so on, whatever its extension.
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(stem)) stem = `_${stem}`;
  if (!stem || /^[.\-_ ]*$/.test(stem)) stem = 'document';
  return `${stem.slice(0, 110).trim()}.${ext ?? 'bin'}`;
};

/** The saved lab report's SHA-256: kept on the record since round 5, else from a lab signature it matches. */
const savedSha = (record: StrainRecord, attestations: readonly Record<string, unknown>[]): string | undefined => {
  if (!record.dnaFingerprint) return undefined;
  if (record.dnaFileSha256 && isHex64(record.dnaFileSha256.toLowerCase())) return record.dnaFileSha256.toLowerCase();
  for (const a of attestations) {
    if (isString(a.documentHash) && pairingFingerprintOfSha(a.documentHash) === record.dnaFingerprint)
      return a.documentHash;
  }
  return undefined;
};

/** { labSalt } when a lab signed the saved report bound to the record with one of its deliveries' salts. */
const labLinkParamsAsSalt = (
  record: StrainRecord,
  fileSha256: string,
  attestations: readonly Record<string, unknown>[],
): { labSalt?: string } => {
  const atts = attestations.filter(
    (a): a is { attestationId: string; subjectCommitment: string; documentHash: string } =>
      isString(a.attestationId) && isString(a.subjectCommitment) && isString(a.documentHash),
  );
  const ls = labLinkParams({ dnaFileSha256: fileSha256, offerKeys: record.offerKeys }, atts)[LAB_SALT_PARAM];
  return ls ? { labSalt: ls } : {};
};

/** Thrown with words for the holder; nothing is downloaded. */
export class BundleRefusal extends Error {}

/**
 * Every delivery of this plant the holder made, with the sample details each side wrote and
 * the lab's receipt for it (custody.ts custodyView): the declaration says which were signed
 * for and which lab codes were never used (round 2 of the 15 Oct review). "covered" only when
 * the receipt's signature is in the bundle, checks here, is about this record and isn't
 * withdrawn by its signer.
 */
export const custodyEntries = async (
  record: Pick<StrainRecord, 'id' | 'recordFingerprint'>,
  deliveries: readonly SentTransfer[],
  attestations: readonly Record<string, unknown>[],
): Promise<CustodyEntry[]> => {
  const out: CustodyEntry[] = [];
  for (const t of deliveries) {
    if (t.source_record !== record.id) continue;
    const receiptId = t.receipt_attestation_id ?? undefined;
    // A delivery with no sample details written: still listed, with whether a receipt's id
    // carries the digest of "nothing written" (it then covers that).
    const view = custodyView(t, receiptId) ?? {
      sample: {},
      arrival: {},
      signed: receiptId ? receiptCovers(receiptId, t) : ('not-covered' as const),
      differences: [],
    };
    let covered: CustodyEntry['covered'] = view.signed;
    if (receiptId) {
      const a = attestations.find((x) => x.attestationId === receiptId);
      const valid =
        !!a &&
        a.type === 'chain-of-custody' &&
        a.subjectCommitment === record.recordFingerprint &&
        (await verifyAttestation(a as unknown as SignedAttestation).catch(() => false));
      const r = a && isObject(a.retraction) ? (a.retraction as unknown as Retraction) : null;
      const withdrawn = !!a && !!r && (await verifyRetraction(r, a as unknown as SignedAttestation).catch(() => false));
      if (!valid || withdrawn) covered = 'unsigned';
    } else covered = 'unsigned';
    const strings = (d: object): Record<string, string> =>
      Object.fromEntries(Object.entries(d).filter((e): e is [string, string] => isString(e[1]) && e[1] !== ''));
    out.push({
      transferId: t.id,
      received: typeof t.claimed_at === 'number',
      receiptAttestationId: receiptId ?? null,
      covered,
      sample: strings(view.sample),
      arrival: strings(view.arrival),
      differences: covered === 'covered' ? [...view.differences] : [],
      ...(t.custodyFormat === 2 && t.custodySalt
        ? { salt: t.custodySalt, format: 'veilcore/sample-custody/v2' as const }
        : {}),
      ...(t.custodyLocked ? { locked: true } : {}),
    });
  }
  return out;
};

/** One root the backup file gives, in evidence.json (source `backup-file`). */
export type FileRootFacts = {
  readonly folder: string;
  readonly batchId: string;
  readonly root: string;
  /** A root VeilCore's registry gave later for a batch it had already given (should never happen). */
  readonly later: boolean;
  /**
   * The same batch root as an earlier folder, with another Midnight transaction the registry gave
   * later: a second date record for one root (should never happen).
   */
  readonly otherTransaction?: boolean;
  readonly proof: InclusionProof;
  readonly anchor: unknown;
  readonly opentimestamps: {
    readonly available: boolean;
    readonly status: string;
    readonly bitcoinBlockHeight?: number;
  };
  /** The stamp file, base64, so verify.html can read it. */
  readonly ots?: string;
  readonly tokens: number;
  /** The time each token states, read from it when it was checked (stamps.ts evidenceFromFile). */
  readonly tokenTimes?: readonly string[];
  readonly files: readonly string[];
};

/**
 * A folder's earliest token, when it is more than 24 hours before the Midnight time the backup
 * file gives that folder (date-rule.ts; review 1 of PR #258, F2). Everything in a folder is the
 * holder's word, so this can only add a warning; the folder's dates are checked with its steps.
 */
export const fileRootConflict = (c: FileRootFacts): { readonly tokenAt: string; readonly ledgerAt: string } | null => {
  const a = fileRootAnchor(c);
  const times = c.tokenTimes ?? [];
  const r = dateRule([a && isString(a.anchoredAt) ? a.anchoredAt : undefined], times);
  const i = r.conflicts.indexOf(true);
  return i >= 0 && r.ledger ? { tokenAt: times[i], ledgerAt: r.ledger } : null;
};

/** The same, in words, for README.txt and the examiner summary. */
export const fileRootConflictWords = (c: FileRootFacts): string | null => {
  const k = fileRootConflict(c);
  return k
    ? `${c.folder}: a timestamp token there says ${utcWords(k.tokenAt) ?? k.tokenAt}, more than 24 hours before the Midnight time the backup file gives that folder (${utcWords(k.ledgerAt) ?? k.ledgerAt}). Rely on the folder's Bitcoin or Midnight date once you have checked it: a timestamp token can't make the record's date earlier.`
    : null;
};

const toB64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));

const tstNames = (n: number): string[] =>
  n === 1 ? ['root.tst'] : Array.from({ length: n }, (_, i) => `root-${i + 1}.tst`);

const fileRootFacts = (c: import('../stamps').FileEvidence, i: number): FileRootFacts => {
  const folder = `proof/backup-file-${i + 1}`;
  return {
    folder,
    batchId: c.batchId,
    root: c.root,
    later: c.later,
    ...(c.otherTransaction ? { otherTransaction: true } : {}),
    proof: c.proof,
    anchor: anchorInForm(c.proof.anchor),
    opentimestamps: c.ots
      ? {
          available: true,
          status: c.ots.status,
          ...(c.ots.height !== undefined ? { bitcoinBlockHeight: c.ots.height } : {}),
        }
      : { available: false, status: 'none' },
    ...(c.ots ? { ots: toB64(c.ots.bytes) } : {}),
    tokens: c.tsts.length,
    ...(c.tokenTimes?.length ? { tokenTimes: [...c.tokenTimes] } : {}),
    files: [
      'inclusion-proof.json',
      'batch-root.txt',
      'root.bin',
      ...(c.ots ? ['root.bin.ots'] : []),
      ...tstNames(c.tsts.length),
      // Written only for a transaction on mainnet or preprod, which have no indexer that works without a key (checkScriptFor).
      ...(scriptFor(c.proof.anchor) ? ['check-on-midnight.mjs'] : []),
    ].map((f) => `${folder}/${f}`),
  };
};

/** Whether check-on-midnight.mjs is written for this anchor (checkScriptFor's own test). */
const scriptFor = (a: unknown): boolean =>
  isObject(a) && isString(a.txHash) && isString(a.network) && SCRIPT_NETWORKS.includes(a.network);

/** A file root's Midnight transaction, when the backup file names one. */
export const fileRootAnchor = (c: FileRootFacts): Record<string, unknown> | null =>
  isObject(c.anchor) && isString(c.anchor.txHash) ? c.anchor : null;

/**
 * What the roots a backup file gives (source `backup-file`) carry to date the record, for every
 * page of a bundle made from it (review 8 of PR #233: those pages said "not in a batch yet" and
 * "not dated on any network yet" while the file named a transaction, a Bitcoin block and a token).
 */
export const fileDating = (ev: Evidence) => {
  const roots = ev.registry.source === 'backup-file' ? (ev.registry.fileRoots ?? []) : [];
  const anchors = roots.map(fileRootAnchor).filter((a): a is Record<string, unknown> => !!a);
  return {
    roots,
    /** Some root names a transaction (any network). */
    tx: anchors.length > 0,
    mainnet: anchors.some((a) => a.network === 'mainnet'),
    testNetworks: [...new Set(anchors.filter((a) => a.network !== 'mainnet').map((a) => networkWords(a.network)))],
    ots: roots.some((c) => c.opentimestamps.available),
    bitcoin: roots.some((c) => c.opentimestamps.available && c.opentimestamps.status === 'bitcoin'),
    tokens: roots.some((c) => c.tokens > 0),
  };
};

/**
 * The line about what dates the record, for a bundle made from a backup file: in place of "not
 * dated on any network yet". Null when the file names a main-network transaction (nothing to warn
 * of) or the bundle wasn't made from a file.
 */
export const fileDatingNote = (ev: Evidence): string | null => {
  const f = fileDating(ev);
  if (!f.roots.length || f.mainnet) return null;
  const stamps = [
    f.bitcoin ? 'a Bitcoin stamp that names a block' : null,
    f.tokens ? 'an RFC 3161 token' : null,
  ].filter(Boolean);
  const separate = stamps.length
    ? ` It also has ${stamps.join(' and ')} for the batch root: ${stamps.length > 1 ? 'each a separate date' : 'a separate date'}, once you check it yourself.`
    : '';
  if (f.testNetworks.length)
    return `The holder’s backup file names a Midnight transaction for this record only on ${f.testNetworks.join(' and ')}. A test network can be reset and its dates carry no weight: treat that transaction as practice data.${separate}`;
  if (stamps.length) return `The holder’s backup file names no Midnight transaction for this record.${separate}`;
  return `The holder’s backup file names no Midnight transaction, no Bitcoin stamp that names a block and no RFC 3161 token for this record${f.ots ? ' (its Bitcoin stamp is still pending)' : ''}. Until one of them checks, nothing here dates it.`;
};

/** A backup file folder's files, for README.txt's list of files. */
export const fileRootFileWords = (c: FileRootFacts): string => {
  const has = (f: string) => c.files.includes(`${c.folder}/${f}`);
  const parts = [
    "inclusion-proof.json (the proof: the steps from the record's proof code to this batch root)",
    'batch-root.txt and root.bin (this batch root, as text and as 32 bytes)',
    has('root.bin.ots') ? 'root.bin.ots (the Bitcoin stamp file, OpenTimestamps, for root.bin)' : null,
    c.tokens
      ? `${tstNames(c.tokens).join(', ')} (the timestamp token${c.tokens === 1 ? '' : 's'}, RFC 3161, over root.bin)`
      : null,
    has('check-on-midnight.mjs')
      ? 'check-on-midnight.mjs (a short script that reads the batch root from Midnight itself, with no VeilCore server)'
      : null,
  ].filter(Boolean);
  return `from the holder's backup file, not confirmed with VeilCore's registry: ${parts.join('; ')}.`;
};

/** How many roots and folders a backup file gives, for the line that opens their list. */
export const fileFolderWords = (roots: readonly FileRootFacts[]): string => {
  const distinct = new Set(roots.map((c) => `${c.batchId} ${c.root}`)).size;
  if (distinct === roots.length)
    return `${roots.length === 1 ? 'the batch root' : `${roots.length} batch roots`} the holder's backup file gives for this record, ${roots.length === 1 ? 'in its own folder' : 'each in its own folder'} with all its files.`;
  return `${distinct === 1 ? 'the batch root' : `${distinct} batch roots`} the holder's backup file gives for this record, in ${roots.length} folders with all their files: one for each Midnight transaction the file names for a root.`;
};

/** Whether the backup file (and any root the registry gave this browser for the batch) names more than one root. */
export const fileRootsDisagree = (ev: Evidence): boolean =>
  new Set([...(ev.registry.fileRoots ?? []).map((c) => `${c.batchId} ${c.root}`), ...(ev.registry.registryRoots ?? [])])
    .size > 1;

/** How a folder from the backup file was given, for the line that names it: '' for the file's first answer. */
export const fileRootGiven = (c: FileRootFacts): string =>
  c.otherTransaction
    ? " (the same batch root as another folder, with another Midnight transaction: VeilCore's registry gave this second date record for the root later)"
    : c.later
      ? " (VeilCore's registry gave this root later, after giving another for the same batch)"
      : '';

/** Each batch root the backup file names more than one Midnight transaction for, with each folder's. */
export const fileTxConflicts = (ev: Evidence): FileRootFacts[][] => {
  const by = new Map<string, FileRootFacts[]>();
  for (const c of ev.registry.source === 'backup-file' ? (ev.registry.fileRoots ?? []) : []) {
    if (!fileRootAnchor(c)) continue;
    const k = `${c.batchId} ${c.root}`;
    by.set(k, [...(by.get(k) ?? []), c]);
  }
  // Two transactions are two by chain, network and hash (stamps.ts txKey, rule B's identity): the
  // same hash on the main network and on Preview is two (review 13 of PR #233, polish 3).
  return [...by.values()].filter((l) => new Set(l.map((c) => txKey(fileRootAnchor(c)!))).size > 1);
};

/**
 * The lines every page of a bundle from a backup file gives when the file names more than one
 * transaction for one root (review 10 of PR #233, blocker 3): what happened, then each folder's
 * transaction by name. Plain text; each page escapes or wraps it as it needs.
 */
export const fileTxConflictLines = (ev: Evidence): string[] =>
  fileTxConflicts(ev).flatMap((l) => [
    `${TWO_TX_WORDS} Batch root ${l[0].root}:`,
    ...l.map((c) => {
      const a = fileRootAnchor(c)!;
      return `- ${c.folder}: transaction ${String(a.txHash)} on ${networkWords(a.network)}${c.otherTransaction ? ', given later' : ', given first'}.`;
    }),
  ]);

/**
 * The bundle's batch files are the copy kept in the holder's browser (refreshed at each backup),
 * not the registry's answer now: with the registry out of reach, or when it gives another root now
 * (review 13 of PR #233, polish 1).
 */
export const keptCopy = (ev: Evidence): boolean => ev.registry.source === 'this-device' || !!ev.registry.registryRoot;

/**
 * When the stamp's status was reported, to follow the status straight on: when the bundle was
 * made, or in the copy kept in the browser at its last backup (that copy is refreshed only by a
 * backup that reaches the registry: review 1 of PR #241, polish 1).
 */
export const stampReportedWhen = (ev: Evidence, whose: string): string =>
  keptCopy(ev) ? `, in the copy kept in ${whose} browser at its last backup` : ' when the bundle was made';

/** "transaction … on Midnight's main network", or "no Midnight transaction" for none. */
const txWords = (a: Record<string, unknown> | null): string =>
  a && isString(a.txHash) ? `transaction ${a.txHash} on ${networkWords(a.network)}` : 'no Midnight transaction';

/**
 * Rule A's one line: the bundle describes the main-network transaction the holder's browser kept
 * first for this batch root, and VeilCore's registry has since named something else for it.
 * Null when it hasn't.
 */
export const keptAnchorLine = (ev: Evidence): string | null => {
  const other = registryOtherWords(ev, "the holder's browser");
  const kept = ev.batch?.anchor;
  if (!other || !kept) return null;
  return `This bundle describes ${txWords(kept)}, the first main-network transaction VeilCore's registry gave the holder's browser for this batch root. The registry ${other} for it, which an honest registry never does. Rely only on a transaction that you check yourself wrote this batch root.`;
};

type OtherBatch = { readonly root: string; readonly batchId?: string; readonly anchor: Record<string, unknown> | null };

/**
 * The same batch root as the one the bundle describes, under another batch id (review 1 of PR #241,
 * blocker 2): then it is another batch, not another batch root. `id` is the other batch id when it
 * differs from the described one, else null.
 */
const otherBatchOf = (ev: Evidence, o: OtherBatch): { readonly sameRoot: boolean; readonly id: string | null } => {
  const root = ev.batch?.root ?? ev.proof?.root;
  const batchId = ev.batch?.batchId ?? ev.proof?.batchId;
  return {
    sameRoot: !!root && o.root === root,
    id: isBatchId(o.batchId) && o.batchId !== batchId ? o.batchId : null,
  };
};

/**
 * Rule A for roots (review 12, blocker 2): the registry now gives another batch root for the
 * record, or another batch for the same root, and the bundle is built on the first it gave the
 * holder's browser. Null when it doesn't.
 */
export const otherRootLine = (ev: Evidence, mine = false): string | null => {
  const o = ev.registry.registryRoot;
  if (!o) return null;
  const b = otherBatchOf(ev, o);
  const end = `; this ${mine ? 'declaration' : 'bundle'} describes the first it gave ${mine ? 'my' : "the holder's"} browser. An honest registry never does this.`;
  return b.sameRoot
    ? `VeilCore's registry now gives ${mine ? 'my' : 'this'} record another batch${b.id ? `, ${b.id},` : ''} for the same batch root ${o.root} (${txWords(o.anchor)})${end}`
    : `VeilCore's registry now gives another batch root, ${o.root} (${b.id ? `batch ${b.id}, ` : ''}${txWords(o.anchor)}), for ${mine ? 'my' : 'this'} record${end}`;
};

/** "another batch root", "other batches", …: what the set-aside list holds (review 1 of PR #241, polish 4). */
const asideNoun = (ev: Evidence, l: readonly OtherBatch[], roots = 'batch roots'): string => {
  const same = l.filter((o) => otherBatchOf(ev, o).sameRoot).length;
  const one = roots.replace(/s$/, '');
  if (same === 0) return l.length === 1 ? `another ${one}` : `other ${roots}`;
  if (same === l.length) return l.length === 1 ? 'another batch' : 'other batches';
  return `other batches and ${roots}`;
};

/**
 * Other batch roots (or other batches for the same root) the registry gave the holder's browser for
 * the record before, set aside (review 13, polish 4): named, as the set-aside transactions of the
 * same root are. Null for none.
 */
export const asideRootsLine = (ev: Evidence, mine = false): string | null => {
  const l = ev.registry.asideRoots;
  if (!l?.length) return null;
  const item = (o: OtherBatch): string => {
    const b = otherBatchOf(ev, o);
    return b.sameRoot
      ? `batch ${b.id ?? '[not given]'} for the same batch root ${o.root} (${txWords(o.anchor)})`
      : `${o.root} (${b.id ? `batch ${b.id}, ` : ''}${txWords(o.anchor)})`;
  };
  return `After the first, VeilCore's registry also gave ${mine ? 'my' : "the holder's"} browser ${asideNoun(ev, l)} for ${mine ? 'my' : 'this'} record, set aside there: ${l.map(item).join(', and ')}. This ${mine ? 'declaration' : 'bundle'} describes the first. An honest registry never does this.`;
};

/**
 * The registry reports another contract now for the transaction described (review 12, polish 1),
 * or null. The declaration's form (`mine`) states it and gives the reader no order (review 1 of
 * PR #241, blocker 1).
 */
export const otherContractLine = (ev: Evidence, mine = false): string | null => {
  const c = ev.registry.nowContract;
  const a = ev.batch?.anchor;
  if (!c || !a || !isString(a.contractAddress)) return null;
  return mine
    ? `VeilCore's registry now reports contract ${c} for ${txWords(a)}; this declaration names contract ${a.contractAddress}, the one VeilCore's registry reported to my browser first. The transaction itself shows which contract it called.`
    : `VeilCore's registry now reports contract ${c} for ${txWords(a)}; this bundle names contract ${a.contractAddress}, the one the registry reported first. The transaction itself shows which contract it called: go by that.`;
};

/** What VeilCore's registry named for the batch root besides the kept transaction (rule A), or null. */
export const registryOtherWords = (ev: Evidence, whose: string): string | null => {
  const r = ev.registry;
  // In the order they came: the ones set aside, then the registry's answer now (review 12, polish 2).
  const other = [
    ...(r.laterAnchors?.length ? [`later gave ${whose} ${r.laterAnchors.map(txWords).join(', and ')}`] : []),
    ...(r.registryNow !== undefined ? [`now names ${txWords(r.registryNow)}`] : []),
  ];
  return other.length ? other.join(', and ') : null;
};

export const buildEvidence = async (
  record: StrainRecord,
  gathered: Gathered,
  options: EvidenceOptions,
  keys?: RecordKeys,
): Promise<Evidence> => {
  const now = options.now ?? new Date();
  if (!record.recordFingerprint || !record.nonce) {
    throw new BundleRefusal(
      'This record was sealed before its details were kept in a form anyone can check, so no bundle can be made.',
    );
  }
  const input = { ...record, nonce: record.nonce };
  if ((await fingerprintRecord(input)) !== record.recordFingerprint) {
    throw new BundleRefusal(
      'This record’s proof code doesn’t match its details, so a bundle couldn’t be tied to it. Nothing was downloaded.',
    );
  }
  const sealedFields = committedRecordFields(input);
  const canonical = canonicalise(sealedFields);
  const contentHash = await contentHashOf(input);

  let key: Evidence['key'] = null;
  if (options.includeKey) {
    if (!record.keyBinding)
      throw new BundleRefusal('This record was sealed before records named their key, so there is no key to include.');
    if (!keys?.recordSecret) {
      throw new BundleRefusal(
        'This record’s key isn’t in this browser. Open your backup here first, or leave the key out.',
      );
    }
    const b = bindingForSecret(keys.recordSecret);
    if (b.keyBinding !== record.keyBinding) {
      throw new BundleRefusal(
        'The key in this browser isn’t the one this record names, so it was not included. Nothing was downloaded.',
      );
    }
    const stamp = keys.anchor && keys.anchor.identity === b.identity ? keys.anchor : undefined;
    key = {
      identity: b.identity,
      keySalt: b.keySalt,
      keyBinding: b.keyBinding,
      contentHash,
      ...(stamp
        ? {
            keyStamp: {
              network: stamp.network,
              contractAddress: stamp.contractAddress,
              txHash: stamp.txHash,
              blockHeight: stamp.blockHeight,
              ...(stamp.anchoredAt ? { anchoredAt: iso(stamp.anchoredAt) } : {}),
            },
          }
        : {}),
    };
  }

  let labReport: Evidence['labReport'] = null;
  if (record.dnaFingerprint) {
    let fileSha256 = savedSha(record, gathered.attestations);
    let fileIncluded: string | undefined;
    if (options.labFile) {
      const sha = await sha256OfBytes(options.labFile.bytes);
      const matches = fileSha256 ? sha === fileSha256 : pairingFingerprintOfSha(sha) === record.dnaFingerprint;
      if (!matches) {
        throw new BundleRefusal(
          `${options.labFile.name || 'That file'} isn’t the lab report saved to this ${isAnimal(record) ? 'animal' : isStrain(record) ? 'strain' : 'plant'}, so it wasn’t included. Nothing was downloaded.`,
        );
      }
      fileSha256 = sha;
      // In a folder of its own, so no name can land on another file in the bundle.
      fileIncluded = `${LAB_FILE_DIR}/${safeFileName(options.labFile.name)}`;
    }
    labReport = {
      pairingFingerprint: record.dnaFingerprint,
      ...(fileSha256 ? { fileSha256 } : {}),
      ...(record.dnaFileName ? { fileName: record.dnaFileName } : {}),
      ...(record.dnaPairedAt ? { pairedAt: iso(record.dnaPairedAt) } : {}),
      ...(fileIncluded ? { fileIncluded } : {}),
      ...(record.dnaPairSalt && dnaBindingOf(record)
        ? { pairSalt: record.dnaPairSalt, pairBinding: dnaBindingOf(record) }
        : {}),
      ...(fileSha256 ? labLinkParamsAsSalt(record, fileSha256, gathered.attestations) : {}),
    };
  } else if (options.labFile) {
    throw new BundleRefusal(
      `No lab report is saved to this ${isAnimal(record) ? 'animal' : isStrain(record) ? 'strain' : 'plant'}, so there is nothing to include.`,
    );
  }

  const custody = options.deliveries ? await custodyEntries(record, options.deliveries, gathered.attestations) : [];

  // A document's own files, when the holder picked them: each must be one of the sealed files.
  const documentFiles: { path: string; sha256: string; sealedName: string }[] = [];
  if (options.documentFiles?.length) {
    const sealed = Array.isArray(sealedFields.files)
      ? (sealedFields.files as { name?: unknown; sha256?: unknown }[])
      : null;
    if (!sealed) throw new BundleRefusal('This record seals no files, so there is nothing to include.');
    const used = new Set<string>();
    for (const f of options.documentFiles) {
      const sha = await sha256OfBytes(f.bytes);
      const match = sealed.find((s) => s.sha256 === sha);
      if (!match) {
        throw new BundleRefusal(
          `${f.name || 'That file'} isn’t byte for byte any file sealed in this record, so it wasn’t included. Nothing was downloaded.`,
        );
      }
      if (documentFiles.some((d) => d.sha256 === sha)) continue;
      // In a folder of their own; two different files can't take one name.
      const base = documentFileName(isString(match.name) ? match.name : f.name);
      let name = base;
      for (let n = 2; used.has(name.toLowerCase()); n++) name = `${n}-${base}`;
      used.add(name.toLowerCase());
      documentFiles.push({
        path: `${DOCUMENT_FILE_DIR}/${name}`,
        sha256: sha,
        sealedName: isString(match.name) ? match.name : '',
      });
    }
  }

  const laterAnchors = (gathered.laterAnchors ?? []).map(anchorInForm).filter((a) => a !== null);
  return {
    format: EVIDENCE_FORMAT,
    createdAt: now.toISOString(),
    madeBy: 'The VeilCore site, from this browser’s copy of the record.',
    spec: {
      version: specVersionLine(),
      sdkVersion: DOCS_VERSION,
      sdkCommit: DOCS_COMMIT,
      canonicalisationFrom: `veilcore-records ${SDK_VERSION}, dist/canonical.js`,
    },
    record: {
      id: record.id,
      fingerprint: record.recordFingerprint,
      fingerprintAlgorithm: record.keyBinding ? KEY_BOUND_ALGORITHM : CONTENT_ALGORITHM,
      sealedFields,
      canonical,
      contentHash,
      sealedAtDeviceClock: iso(record.loggedAt),
    },
    registry: {
      firstSeen: gathered.registryFirstSeen,
      source: gathered.source,
      note:
        gathered.source === 'backup-file'
          ? `${UNCONFIRMED_WORDS} The proof, the Bitcoin stamp file and the RFC 3161 tokens were each checked against the record or that batch root in the holder’s browser; that shows they belong together, not that this is the root VeilCore recorded. Nothing from the file was kept in the browser. Lab signatures the registry serves are not in this bundle.`
          : gathered.source === 'this-device'
            ? 'Made from the copy kept in the holder’s browser (from its backups): VeilCore’s registry could not be reached. The proof, the Bitcoin stamp file and the RFC 3161 token were each checked against the record or its batch root in that browser; the anchor is the transaction the registry operator reported when the copy was made; nobody has looked it up on the chain for you. Lab signatures the registry serves are not in this copy.'
            : 'firstSeen is VeilCore’s registry’s own clock, its word only. The anchor is the transaction the registry operator reported; nobody has looked it up on the chain for you.',
      ...(gathered.fileRoots?.length ? { fileRoots: gathered.fileRoots.map(fileRootFacts) } : {}),
      ...(gathered.registryRoots?.length ? { registryRoots: gathered.registryRoots } : {}),
      // Every anchor the registry named besides the one described, held to its form (anchor-form.ts)
      // like the described one: one in any other form is "none" (null), never printed.
      ...(gathered.registryNow !== undefined ? { registryNow: anchorInForm(gathered.registryNow) } : {}),
      ...(laterAnchors.length ? { laterAnchors } : {}),
      ...(gathered.registryRoot
        ? { registryRoot: { ...gathered.registryRoot, anchor: anchorInForm(gathered.registryRoot.anchor) } }
        : {}),
      ...(gathered.asideRoots?.length
        ? { asideRoots: gathered.asideRoots.map((o) => ({ ...o, anchor: anchorInForm(o.anchor) })) }
        : {}),
      ...(gathered.nowContract ? { nowContract: gathered.nowContract } : {}),
    },
    proof: gathered.proof,
    batch: gathered.batch,
    labReport,
    signatures: gathered.attestations,
    ...(custody.length ? { custody } : {}),
    ...(documentFiles.length ? { documentFiles } : {}),
    key,
  };
};

// ---- the words ---------------------------------------------------------------------------

/** A lab signature the holder's browser checked, for README.txt, EXAMINER-SUMMARY.html and the declaration. */
export type SignatureLine = {
  ok: boolean;
  withdrawn: boolean;
  text: string;
  /** The signed statement, as served, for the summary's table. Present when ok. */
  attestationId?: string;
  type?: string;
  /** "a lab report", "a receipt for a sample", or the type in quotes. */
  what?: string;
  /**
   * What the signed SHA-256 (documentHash) is of, in words: a lab report file's, or, for a
   * receipt, the lab's own record of the delivery (never the sample itself).
   */
  documentWords?: string;
  publicKey?: string;
  /** The name the key gives itself: not checked. */
  displayName?: string;
  documentHash?: string;
  issuedAt?: string;
  withdrawnAt?: string;
  withdrawnReason?: string;
  /** It is about the lab report saved to this plant. */
  savedReport?: boolean;
};

const TYPE_WORDS: Record<string, string> = {
  'laboratory-report': 'a lab report',
  'chain-of-custody': 'a receipt for a sample',
};

export const signatureLines = async (
  signatures: readonly Record<string, unknown>[],
  fingerprint: string,
  savedFileSha?: string,
  /** What the record describes: "the lab report saved to this plant" or "… this animal". */
  subject: Subject = 'plant',
  /** The lab report salt (round 6, lab-doc.ts): a bound lab report signature is matched with it. */
  labSalt?: string,
): Promise<SignatureLine[]> => {
  const out: SignatureLine[] = [];
  for (const a of signatures) {
    const attester = isObject(a.attester) ? a.attester : {};
    const key = isString(attester.publicKey) ? attester.publicKey : '(no key)';
    // Made before round 6 over the report's SHA-256 (CONTRACT.md #34): the registry shows it
    // only to the delivery's sender and lab. Said so, never as a signature that fails.
    if (a.documentWithheld === true) {
      out.push({
        ok: false,
        withdrawn: false,
        text: `The registry says the key ${key} signed a lab report about this record at ${oneLine(a.issuedAt)}. It was signed before 17 October 2026, over the report file's SHA-256, so the registry shows it only to the delivery's sender and lab, and it isn't in this bundle.`,
      });
      continue;
    }
    const valid = await verifyAttestation(a as unknown as SignedAttestation).catch(() => false);
    if (!valid || a.subjectCommitment !== fingerprint) {
      out.push({
        ok: false,
        withdrawn: false,
        text: `A signature (${oneLine(a.attestationId)}) that does not check. Ignore it.`,
      });
      continue;
    }
    const r = isObject(a.retraction) ? (a.retraction as unknown as Retraction) : null;
    const withdrawn = r ? await verifyRetraction(r, a as unknown as SignedAttestation).catch(() => false) : false;
    // Everything the signer typed goes on one line: a line break or direction mark in a name
    // or a type can't start lines of its own in README.txt or the declaration (words.ts oneLine).
    const what = TYPE_WORDS[String(a.type)] ?? `"${oneLine(a.type)}"`;
    const displayName = isString(attester.displayName) ? oneLine(attester.displayName) : undefined;
    // Who holds the key, in the words the check pages use (docs/lab-identity-levels.md). The bundle
    // is read offline, so it can't look up a lab's website or a public listing: always "not verified".
    const name =
      (displayName !== undefined ? ` (it calls itself "${displayName}"; not verified)` : '') +
      // VeilCore's own demo key (demo-lab.ts), whatever it calls itself.
      (isDemoLabKey(key) ? enT.t('app.signer.demo', { who: '' }) : '');
    const bound =
      a.type === 'laboratory-report' &&
      isString(a.attestationId) &&
      isBoundLabDocument({ attestationId: a.attestationId });
    const saved =
      savedFileSha &&
      a.type === 'laboratory-report' &&
      isString(a.attestationId) &&
      isString(a.subjectCommitment) &&
      signsReport(
        {
          attestationId: a.attestationId,
          subjectCommitment: a.subjectCommitment,
          documentHash: isString(a.documentHash) ? a.documentHash : undefined,
        },
        savedFileSha,
        labSalt ? [labSalt] : [],
      )
        ? ` It is the lab report saved to this ${subject}.`
        : '';
    const doc = oneLine(a.documentHash);
    const receipt = a.type === 'chain-of-custody';
    const documentWords = receipt
      ? 'the code of the lab’s own record of the delivery (not a hash of the sample)'
      : bound
        ? 'a code that binds the lab report file to this record with a salt only the sender and the lab hold (lab/lab-report-pairing.json labSalt, when the holder included it)'
        : a.type === 'laboratory-report'
          ? 'the SHA-256 of the lab report file'
          : 'the SHA-256 of the signed document';
    const text =
      (receipt
        ? `The key ${key}${name} signed ${what} about this record at ${oneLine(a.issuedAt)} (the signer's own clock). Its signed SHA-256, ${doc}, is the code of the lab's own record of the delivery, not a hash of the sample.`
        : bound
          ? `The key ${key}${name} signed ${what} about this record at ${oneLine(a.issuedAt)} (the signer's own clock), over the code ${doc}, which binds the report file to this record with a salt only the sender and the lab hold.${saved}`
          : `The key ${key}${name} signed ${what} with SHA-256 ${doc}, about this record, at ${oneLine(a.issuedAt)} (the signer's own clock).${saved}`) +
      (withdrawn && r ? ` The same key withdrew it at ${oneLine(r.retractedAt)} (${oneLine(r.reason)}).` : '');
    out.push({
      ok: true,
      withdrawn,
      text,
      attestationId: oneLine(a.attestationId),
      type: oneLine(a.type),
      what,
      documentWords,
      publicKey: key,
      ...(displayName !== undefined ? { displayName } : {}),
      documentHash: doc,
      issuedAt: oneLine(a.issuedAt),
      ...(withdrawn && r ? { withdrawnAt: oneLine(r.retractedAt), withdrawnReason: oneLine(r.reason) } : {}),
      savedReport: !!saved,
    });
  }
  return out;
};

/** Every file in the bundle, with what it is, in the order README.txt lists them. */
/**
 * The partner kit release the check script installs: on npm, with checkBatchAnchor (docs/PARTNERS.md).
 * 0.4.0 was the first that reads a batch dated after Midnight's Ledger 9 fork (6 Nov 2026) and
 * finds a transaction by the hash this script passes. 0.5.0 checks a batch on every pinned
 * contract, version 1 and, once pinned, version 2, reading each by its own decoder
 * (docs/contract-v2.md 3.1, rule 10). partner-kit/package.json must match (bundle.test.ts), and
 * it must be on npm before a site carrying it is deployed.
 */
export const CONTRACTS_PACKAGE = '@veilcore/contracts@0.5.0';
/**
 * The networks the script is written for: the ones with no public indexer that works without
 * a key or an address of the reader's choosing (partner-kit network.ts BlockfrostNetwork).
 */
const SCRIPT_NETWORKS = ['mainnet', 'preprod'];

/** The setting the script reads an indexer's address from (the witness script in veilcore-api reads the same name). */
export const SCRIPT_INDEXER_ENV = 'MIDNIGHT_INDEXER_URL';

/**
 * proof/check-on-midnight.mjs (persona review, 17 Oct): the one command that reads the batch
 * root from Midnight without any VeilCore server, for an examiner whose explorer doesn't show
 * it. Only for a batch recorded in a transaction on mainnet or preprod.
 *
 * It asks any Midnight indexer the reader chooses, by its address (Blockfrost, the one
 * provider the script knew, takes no new accounts since 1 Dec 2026 and is closing). A
 * Blockfrost project id still works while Blockfrost serves the network. The script names no
 * indexer itself: the address comes from the reader only, hidden, because it can carry a key.
 * Every published @veilcore/contracts takes `indexer`, so no new package is needed.
 *
 * A bundle cannot be changed once it is downloaded, so what the script prints is strict: no
 * part of the address that can be a key, at any length, the host name included, and never the
 * checking code's or the indexer's own words when nothing could be checked (the script's header
 * says exactly what; bundle.test.ts runs it against stand-in indexers that echo the request).
 */
export const checkScriptFor = (ev: Evidence): string | null => {
  const a = ev.batch?.anchor;
  if (!a || !isString(a.txHash) || !isString(a.network) || !SCRIPT_NETWORKS.includes(a.network) || !ev.batch)
    return null;
  const network: string = a.network;
  const s = (v: string) => JSON.stringify(v);
  const listed =
    network === 'preprod' && isString(a.contractAddress) ? pinnedAt(PREPROD_PINNED, a.contractAddress) : undefined;
  const version = listed?.kind === 'veilcore' ? listed.version : undefined;
  return [
    "// Checks on Midnight that the transaction below wrote this record's batch root, without any",
    '// VeilCore server: it asks a Midnight indexer directly, one you choose.',
    '//',
    "// It runs VeilCore's published, open-source checking code (" + CONTRACTS_PACKAGE + ' on npm); read it',
    '// first if you like. You need Node 24 and the address of an indexer for Midnight ' + network + ': your own',
    "// (Midnight's documentation says how to run one) or a provider's. A Blockfrost project id for",
    '// Midnight ' + network + ' works too, for as long as Blockfrost serves it: Blockfrost takes no new',
    '// accounts since 1 December 2026 and is closing.',
    '// In this folder:',
    '//',
    '//   npm install --save-exact ' + CONTRACTS_PACKAGE,
    '//   node check-on-midnight.mjs',
    '//',
    "// It asks for the indexer's address (its GraphQL address, https://...) or a Blockfrost project",
    '// id, and hides what you type or paste: an address can carry a key. Never put either after the',
    '// command: your shell would keep it in its history file. To give it without the question',
    '// (macOS or Linux), set it hidden first: read -s ' + SCRIPT_INDEXER_ENV + ', paste, press Enter,',
    '// then export ' + SCRIPT_INDEXER_ENV + ', run the command, then unset ' + SCRIPT_INDEXER_ENV + '.',
    '// (A Blockfrost project id the same way, in BLOCKFROST_PROJECT_ID.)',
    '//',
    '// What it prints, and how it ends:',
    '//   exit 0  "accepted": true, with the block and its time: that transaction wrote this root.',
    '//   exit 1  "accepted": false, with the reason: the indexer was asked, and the answer is no.',
    '//           The transaction wrote a different root, or the indexer has no such transaction,',
    '//           or the transaction failed, or it is not a single batch-dating call (anchorBatch)',
    "//           on a VeilCore contract. For the last three the reason is this script's own",
    "//           sentence, not the checking code's.",
    '//   exit 2  nothing could be checked: no address or id was given, the address was refused, or',
    '//           the indexer could not be asked or gave an answer that could not be used.',
    '//',
    '// What it never prints, because any of it can be a key: the address you gave or any part of',
    '// it. That is the host name (and port), anything before an "@", every query value and every',
    '// value after a "#", and every part of the path except the words api, graphql, ws and a',
    '// version (v0 to v9); and a Blockfrost project id. Each is replaced by [hidden] in the answer.',
    '// A part of 8 or more characters is replaced wherever it appears; a shorter one where it',
    '// stands by itself, not inside a longer word or number. When nothing could be checked it',
    '// prints a sentence of its own, never the words of the indexer or of the checking code, and',
    '// says only whether the address was https and which network was expected. So "the indexer',
    '// has no such transaction" (exit 1) is never confused with "the indexer could not be asked"',
    '// (exit 2).',
    "import { checkBatchAnchor } from '@veilcore/contracts';",
    '',
    'if (process.argv.length > 2) {',
    "  console.error('Not run: give the indexer address or project id when asked, or in " +
      SCRIPT_INDEXER_ENV +
      " or');",
    "  console.error('BLOCKFROST_PROJECT_ID, never after the command (your shell keeps commands in its history). If');",
    "  console.error('you typed a key or an id there, change it at its provider and clear that line from your');",
    "  console.error('shell history.');",
    '  process.exit(2);',
    '}',
    '// Asks without showing what is typed or pasted (Enter ends it, Ctrl+C stops).',
    'const askHidden = (question) =>',
    '  new Promise((resolve) => {',
    '    const input = process.stdin;',
    '    process.stderr.write(question);',
    '    input.setRawMode(true);',
    "    input.setEncoding('utf8');",
    "    let typed = '';",
    '    const end = (value) => {',
    "      input.removeListener('data', onData);",
    '      input.setRawMode(false);',
    '      input.pause();',
    "      process.stderr.write('\\n');",
    '      resolve(value);',
    '    };',
    '    const onData = (chunk) => {',
    '      for (const ch of chunk) {',
    "        if (ch === '\\r' || ch === '\\n' || ch === '\\u0004') return end(typed);",
    "        if (ch === '\\u0003') {",
    "          process.stderr.write('\\n');",
    '          process.exit(130);',
    '        }',
    "        if (ch === '\\u007f' || ch === '\\b') typed = typed.slice(0, -1);",
    '        else typed += ch;',
    '      }',
    '    };',
    "    input.on('data', onData);",
    '    input.resume();',
    '  });',
    'const fromAddress = (process.env.' + SCRIPT_INDEXER_ENV + " || '').trim();",
    "const fromId = (process.env.BLOCKFROST_PROJECT_ID || '').trim();",
    'const given =',
    '  fromAddress ||',
    '  fromId ||',
    '  (process.stdin.isTTY',
    '    ? (',
    '        await askHidden(',
    '          ' +
      s('Address of a Midnight ' + network + ' indexer (https://...), or a Blockfrost project id (hidden): ') +
      ',',
    '        )',
    '      ).trim()',
    "    : '');",
    'if (!given) {',
    "  console.error('No indexer address and no Blockfrost project id. Run node check-on-midnight.mjs in a terminal and');",
    "  console.error('paste one when asked, or set " + SCRIPT_INDEXER_ENV + " first (read -s, then export).');",
    '  process.exit(2);',
    '}',
    '// An address has a scheme or a slash in it; a Blockfrost project id has neither.',
    "const isAddress = fromAddress !== '' || (fromId === '' && /[:/]/.test(given));",
    'const hidden = new Set([given]);',
    'let source = { blockfrostProjectId: given };',
    "let asked = 'a Blockfrost project id';",
    'if (isAddress) {',
    '  let url = null;',
    '  try {',
    '    url = new URL(given);',
    '  } catch {',
    '    url = null;',
    '  }',
    "  const here = url !== null && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);",
    "  if (url === null || !(url.protocol === 'https:' || (url.protocol === 'http:' && here))) {",
    "    console.error('Not run: an indexer address starts with https:// (http:// only for an indexer on this');",
    "    console.error('computer). Nothing was asked.');",
    '    process.exit(2);',
    '  }',
    '  source = { indexer: url.href };',
    "  asked = url.protocol === 'https:' ? 'an https address' : 'an http address on this computer';",
    '  // Every part of the address that can be a key (the header comment lists them), as written,',
    '  // decoded and percent-encoded.',
    '  const forms = (v) => {',
    '    try {',
    '      const d = decodeURIComponent(v);',
    '      return [v, d, encodeURIComponent(d)];',
    '    } catch {',
    '      return [v];',
    '    }',
    '  };',
    "  const pairs = (text) => (text === '' ? [] : [text, ...text.split('&').flatMap((kv) => [kv, kv.slice(kv.indexOf('=') + 1)])]);",
    '  const ORDINARY = /^(api|graphql|ws|v[0-9])$/;',
    '  for (const part of [',
    '    url.href,',
    '    url.host,',
    '    url.hostname,',
    '    url.username,',
    '    url.password,',
    "    url.username === '' ? '' : url.username + ':' + url.password,",
    '    ...pairs(url.search.slice(1)),',
    '    ...pairs(url.hash.slice(1)),',
    "    ...url.pathname.split('/').filter((p) => !ORDINARY.test(p)),",
    '  ])',
    "    if (part !== '') for (const form of forms(part)) hidden.add(form);",
    '}',
    "const escapeRe = (text) => text.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');",
    'const hide = (text) =>',
    '  [...hidden]',
    '    .sort((x, y) => y.length - x.length)',
    '    .reduce(',
    '      (out, h) =>',
    "        out.replace(new RegExp(h.length >= 8 ? escapeRe(h) : '(?<![A-Za-z0-9])' + escapeRe(h) + '(?![A-Za-z0-9])', 'g'), '[hidden]'),",
    '      text,',
    '    );',
    '// Every piece of text in the answer, however deep, with those parts taken out.',
    'const hideIn = (value) =>',
    "  typeof value === 'string'",
    '    ? hide(value)',
    '    : Array.isArray(value)',
    '      ? value.map(hideIn)',
    "      : value !== null && typeof value === 'object'",
    '        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, hideIn(v)]))',
    '        : value;',
    'let verdict;',
    'try {',
    '  verdict = await checkBatchAnchor({',
    `    network: ${s(network)},`,
    '    ...source,',
    `    txId: ${s(a.txHash)},`,
    ...(isString(a.contractAddress) ? [`    address: ${s(a.contractAddress)},`] : []),
    // Off mainnet a check names its contract version (docs/contract-v2.md 3.1, rule 10.4): said
    // here when preprod's pinned list knows the contract. On mainnet the kit's own list decides.
    ...(network !== 'mainnet' && version !== undefined ? [`    contractVersion: ${s(version)},`] : []),
    `    root: Buffer.from(${s(ev.batch.root)}, 'hex'),`,
    '  });',
    '} catch (e) {',
    "  // The checking code's own words can name the indexer's host (its refusal of an address for",
    '  // another network does) or repeat what the indexer answered, so none of them is printed.',
    '  // Each is compared with a whole sentence the checking code is known to say, start to end,',
    '  // and this script then says its own sentence for it.',
    '  const said = String(e instanceof Error ? e.message : e);',
    '  // 1. The indexer was asked, and the answer is no: exit 1, like "accepted": false.',
    '  const no =',
    "    said === 'No such transaction.'",
    "      ? 'the indexer has no such transaction on Midnight " + network + "'",
    "      : said === 'That transaction did not succeed.'",
    "        ? 'that transaction is on Midnight " + network + " but it failed, so it wrote nothing'",
    "        : said === 'That transaction is not a single anchorBatch call on this contract.' ||",
    "            said === 'That transaction is not a single anchorBatch call on one of VeilCore\\u2019s pinned contracts.'",
    "          ? 'that transaction is not a single batch-dating call (anchorBatch) on a VeilCore contract'",
    '          : null;',
    '  if (no !== null) {',
    '    console.log(JSON.stringify({ accepted: false, reason: no }, null, 2));',
    '    process.exit(1);',
    '  }',
    '  // 2. Nothing could be checked: exit 2.',
    '  const status = /^The indexer answered (\\d{3})\\.$/.exec(said);',
    '  const why = /^Refusing: the network is (mainnet|preprod) but the indexer \\S* is (not|a mainnet one)\\. /.test(said)',
    `    ? ${s('the address names another Midnight network than ' + network)}`,
    '    : /^That is not a Blockfrost project id\\. Create a Midnight (Mainnet|Preprod) project at blockfrost\\.io\\.$/.test(said)',
    "      ? 'that is not a Blockfrost project id'",
    '      : status',
    "        ? 'the indexer answered ' + status[1]",
    "        : 'the indexer could not be asked, or its answer could not be used';",
    "  console.error('Could not check: ' + why + '.');",
    `  console.error('It was asked with ' + asked + ', for Midnight ${network}. Nothing else about it is shown.');`,
    '  process.exit(2);',
    '}',
    "const plain = JSON.parse(JSON.stringify(verdict, (_k, v) => (typeof v === 'bigint' ? String(v) : v)));",
    'console.log(JSON.stringify(hideIn(plain), null, 2));',
    'process.exit(verdict.accepted === true ? 0 : 1);',
    '',
  ].join('\n');
};

export const fileList = (ev: Evidence, hasOts: boolean): { path: string; what: string }[] => {
  const out: { path: string; what: string }[] = [
    { path: 'README.txt', what: 'this file.' },
    {
      path: 'verify.html',
      what: 'the offline check page. Everything it needs is inside it; read its script to see exactly what it does.',
    },
    {
      path: EXAMINER_FILE,
      what: 'a printable summary for a lawyer or examiner: the record as sealed, its proof code, batch and transaction, how it was checked, any lab signatures and sample receipts, and what it shows and does not. Open it in a browser and print it to PDF. It checks nothing itself; verify.html rechecks what it reports.',
    },
    {
      path: DECLARATION_FILE,
      what: "sample text for a written declaration about this record and bundle, with the bundle's facts and every file's SHA-256 filled in. Not legal advice: have a lawyer where you are adapt it.",
    },
    { path: 'evidence.json', what: 'everything below in one machine-readable file (verify.html carries a copy).' },
    { path: 'record/sealed-fields.json', what: 'the record exactly as sealed, made readable.' },
    { path: 'record/sealed-fields.canonical.json', what: 'the exact bytes the proof code was made from.' },
    {
      path: 'record/proof-code.txt',
      what: `the record's proof code, worked out from the sealed fields${ev.record.fingerprintAlgorithm === KEY_BOUND_ALGORITHM ? " and the record's key" : ''}.`,
    },
  ];
  for (const f of ev.documentFiles ?? []) {
    out.push({
      path: f.path,
      what: `a copy of the sealed file ${f.sealedName ? `“${oneLine(f.sealedName)}”` : ''}, byte for byte (SHA-256 ${f.sha256}). verify.html checks it if you pick it.`,
    });
  }
  if (ev.proof && ev.batch) {
    out.push(
      {
        path: 'proof/inclusion-proof.json',
        what: "the proof: the steps from the record's proof code to the batch root.",
      },
      { path: 'proof/batch-root.txt', what: 'the batch root, as text.' },
      { path: 'proof/root.bin', what: 'the batch root as 32 bytes: the file the Bitcoin stamp covers.' },
      {
        path: 'proof/anchors.json',
        what: `where the batch root was recorded, as ${ev.registry.source === 'backup-file' ? "the holder's backup file says (not confirmed)" : "VeilCore's registry reported it"}.`,
      },
    );
    if (hasOts) out.push({ path: 'proof/root.bin.ots', what: 'the Bitcoin stamp file (OpenTimestamps) for root.bin.' });
    if (hasOts && ev.batch.opentimestamps.headersFile === BITCOIN_HEADERS_FILE)
      out.push({
        path: BITCOIN_HEADERS_FILE,
        what: 'the Bitcoin block headers from the stamped block to a checkpoint verify.html pins, as two block explorers gave them when the bundle was made. verify.html checks their proof of work and that they link the stamped block to that checkpoint; nothing takes the explorers’ word.',
      });
    if (ev.batch.rfc3161?.available)
      out.push({
        path: 'proof/root.tst',
        what: 'the timestamp token (RFC 3161) a Time Stamping Authority signed over root.bin.',
      });
    if (checkScriptFor(ev))
      out.push({
        path: 'proof/check-on-midnight.mjs',
        what: 'a short script that reads the batch root from Midnight itself, with no VeilCore server (see "For technical readers").',
      });
  }
  if (ev.labReport) {
    out.push({
      path: 'lab/lab-report-pairing.json',
      what: `the lab report saved to this ${subjectOf(ev.record.sealedFields)}: its SHA-256${ev.labReport.fileSha256 ? '' : ' (not kept for this older pairing)'} and the code that pairs it with the ${subjectOf(ev.record.sealedFields)}.`,
    });
    if (ev.labReport.fileIncluded)
      out.push({ path: ev.labReport.fileIncluded, what: 'the lab report file itself, included by the holder.' });
  }
  if (ev.signatures.length)
    out.push({ path: 'lab/signatures.json', what: 'lab signatures about this record, as the registry stores them.' });
  if (ev.key)
    out.push({
      path: 'key/key-binding.json',
      what: "the record's key (its public ID) and the salt that ties it to the record. Included by the holder: with it, anyone can tie this record to everything its key does on the network.",
    });
  out.push({
    path: 'spec/SPEC-sections.md',
    what: `the parts of the record format these checks follow (spec ${ev.spec.version.replace(/^Version /, 'version ').replace(/ \(.*$/, '')}).`,
  });
  return out;
};

/**
 * README.txt's "TIED TO THE PLANT": whether a DNA report ties this record to the plant
 * (veilcore/dna-tie.ts, in the check page's neutral words), whether anything dates that
 * report, and what a DNA report does and doesn't show. From the signatures checked when
 * the bundle was made: a lab report signature on the saved file's SHA-256, withdrawn or not.
 */
export const tiedToPlantLines = (ev: Evidence, sigs: readonly SignatureLine[], datedBy?: string): string[] => {
  // (A test's evidence may carry only its lab report: then it reads as a plant's, as before.)
  const subject = subjectOf((ev as Partial<Evidence>).record?.sealedFields);
  // In English (the bundle's files are), with "animal" for an animal record (translate.ts forKind).
  // (Never called for a document: README.txt gives it documentFileLines instead.)
  const en = forKind(enT, subject === 'document' ? 'plant' : subject);
  let tie: DnaTie;
  if (!ev.labReport) tie = { state: 'none' };
  else if (!ev.labReport.fileSha256) tie = { state: 'saved' };
  else {
    const signed = sigs.filter((x) => x.ok && x.savedReport && x.type === 'laboratory-report');
    const standing = signed.find((x) => !x.withdrawn);
    const gone = signed.find((x) => x.withdrawn);
    tie = standing
      ? {
          state: 'lab',
          lead:
            standing.displayName !== undefined
              ? `signed by a key calling itself “${standing.displayName}” (not verified; key ${standing.publicKey ?? ''})`
              : `signed by a key nobody has named (not verified; key ${standing.publicKey ?? ''})`,
        }
      : gone
        ? { state: gone.withdrawnReason === 'superseded' ? 'replaced' : 'withdrawn' }
        : { state: 'self' };
  }
  const out = [dnaTieSentence(tie, undefined, 'public', en)];
  if (isTied(tie)) {
    out.push(
      datedBy
        ? `A separate record, ${datedBy}, dates this DNA report's existence: it holds the report's SHA-256, never the report itself. Its own evidence bundle has its date.`
        : "Nothing dates this DNA report yet: it was saved after sealing, so this record's batch doesn't date it.",
    );
    out.push(dnaTieMeaning(en));
  } else if (tie.state === 'none') {
    out.push(
      `A DNA report (a lab's genotype of the ${subject}) is what ties a record to the ${subject} itself. VeilCore doesn't test DNA.`,
    );
  }
  return out;
};

/**
 * README.txt's "THE DOCUMENT'S FILES", for a document record (SPEC 11.11): each sealed file's
 * name, size and SHA-256, how to check a file against them by hand, and what that does and
 * doesn't show. The file itself is never in the record; a copy is in this bundle only if the
 * holder included it.
 */
export const documentFileLines = (ev: Evidence): string[] => {
  const f = ev.record.sealedFields;
  const files = Array.isArray(f.files) ? (f.files as { name?: unknown; sha256?: unknown; size?: unknown }[]) : [];
  const L: string[] = ["THE DOCUMENT'S FILES"];
  L.push(
    `This record seals ${files.length === 1 ? 'one file' : `${files.length} files`} by name, size and SHA-256 code. The ${files.length === 1 ? 'file itself is' : 'files themselves are'} not in the record.`,
  );
  for (const x of files) {
    L.push(
      `- ${isString(x.name) ? oneLine(x.name) : '(no name)'}, ${isNumber(x.size) ? `${x.size} bytes` : 'size not given'}, SHA-256 ${isString(x.sha256) ? x.sha256 : '(missing)'}`,
    );
  }
  L.push(
    ev.documentFiles?.length
      ? `A copy of ${ev.documentFiles.length === files.length ? 'every file' : `${ev.documentFiles.length} of them`} is in ${DOCUMENT_FILE_DIR}/.`
      : 'No copy of the files is in this bundle: the holder gives them to you separately.',
  );
  L.push(
    'To check that a file you have is one of these: open verify.html and pick it under "Check other files", or work out its SHA-256 yourself. On a Mac: shasum -a 256 "the file". On Windows: certutil -hashfile "the file" SHA256. On Linux: sha256sum "the file". It must equal one of the codes above exactly; if one character differs, it is not the same file.',
  );
  L.push(
    "What a match shows: a file with exactly these bytes was in the holder's hands by the record's date. What it doesn't: that the document is genuine, that the issuer named in it issued it, or that what it says is true; the title, type, issuer and dates are the holder's own statements.",
  );
  return L;
};

/**
 * The bundle's own page could have been edited by whoever sent it (summit 5b item 15). Said
 * without VeilCore, as everything here is checked: verify.html says the same words.
 */
export const CHECK_YOURSELF =
  'If someone sent you this bundle, check it with a checker you got yourself, not one they sent.';

/** What a lab's signature does and doesn't cover (summit 5b item 10; app.lr.note.sample). */
export const LAB_SAMPLE = enT.t('app.lr.note.sample');

/**
 * A Midnight step for a root from a backup file, in that root's own folder: the script it names
 * is that folder's, or, when none is written for its network, the step says so.
 */
export const inFolder = (step: string, c: FileRootFacts): string =>
  c.files.includes(`${c.folder}/check-on-midnight.mjs`)
    ? step.replace('proof/check-on-midnight.mjs', `${c.folder}/check-on-midnight.mjs`)
    : step.replace(
        /A technical person can run proof\/check-on-midnight\.mjs \(README\.txt, "For technical readers", says how\): it asks a Midnight indexer directly, with no VeilCore server involved, though the code it runs is VeilCore's published code\./,
        'This bundle has no script that reads it for this network.',
      );

/** README.txt: what each file is, what it proves, what it doesn't. Plain words; formulas at the end. */
/**
 * The dates a token is ranked against (date-rule.ts): only the ones verify.html checks itself,
 * the Bitcoin block time from the checked headers (checkedBlockTime). The times VeilCore's
 * registry reported (the Midnight anchor's, the Bitcoin block's) are left out: a registry that
 * lied could report an early one and hide a conflict (review 1 of PR #258, F1).
 */
export const ledgerTimesOf = (b: BatchFacts | null | undefined): string[] =>
  b && b.opentimestamps.headersFile === BITCOIN_HEADERS_FILE && isString(b.opentimestamps.checkedBlockTime)
    ? [b.opentimestamps.checkedBlockTime]
    : [];

/** The batch's token, when it is more than 24 hours before the earliest Bitcoin or Midnight date. */
export const tokenConflictOf = (
  b: BatchFacts | null | undefined,
): { readonly tokenAt: string; readonly ledgerAt: string } | null => {
  const at = b?.rfc3161.available ? b.rfc3161.genTime : undefined;
  if (!b || !at) return null;
  const r = dateRule(ledgerTimesOf(b), [at]);
  return r.conflict && r.ledger ? { tokenAt: at, ledgerAt: r.ledger } : null;
};

export const readmeText = (
  ev: Evidence,
  sigs: readonly SignatureLine[],
  hasOts = !!ev.batch?.opentimestamps.available,
  dnaReportDatedBy?: string,
  lockedParents = 0,
): string => {
  const name = oneLine(sealedNameOf(ev.record.sealedFields) || ev.record.id);
  const subject = subjectOf(ev.record.sealedFields);
  const anchor = ev.batch?.anchor ?? null;
  const tx = anchor && isString(anchor.txHash) ? anchor.txHash : null;
  const test = anchor ? anchor.network !== 'mainnet' : true;
  const bitcoin = ev.batch && hasOts ? ev.batch.opentimestamps : null;
  const L: string[] = [];
  L.push(`VeilCore evidence bundle: ${name} (${ev.record.id})`);
  L.push(
    `Made ${utcWords(ev.createdAt) ?? ev.createdAt} by the VeilCore site, from the holder's own copy of the record.`,
  );
  L.push('');
  L.push('WHAT THIS IS');
  L.push(
    "Everything needed to check this record's date without VeilCore: the record exactly as it was sealed, the proof that it's in a batch, where that batch was recorded, and verify.html, a page that does the checks on your own computer with no internet.",
  );
  L.push(
    "A batch is a group of records dated together. Its batch root is one code that stands for every record in it: the batch root is what gets recorded on Midnight, and this record's proof leads from its own proof code to it.",
  );
  if (ev.registry.source === 'backup-file') {
    L.push('');
    L.push(`NOT CONFIRMED: ${UNCONFIRMED_WORDS}`);
  }
  const fileRoots = ev.registry.fileRoots ?? [];
  if (fileRoots.length) {
    L.push('');
    L.push(
      `FROM THIS BACKUP FILE: ${fileFolderWords(fileRoots)} Not confirmed with VeilCore's registry${fileRoots.length === 1 ? '' : ', and none is ranked first'}.`,
    );
    for (const c of fileRoots)
      L.push(
        `- ${c.folder}: batch ${batchIdWords(c.batchId)}, batch root ${c.root}${fileRootGiven(c)}${c.opentimestamps.available ? `, a Bitcoin stamp file (${c.opentimestamps.status === 'bitcoin' ? `names block ${c.opentimestamps.bitcoinBlockHeight ?? '?'}` : 'pending'})` : ''}${c.tokens ? `, ${c.tokens} RFC 3161 token${c.tokens === 1 ? '' : 's'}` : ''}.`,
      );
    for (const c of fileRoots) {
      const k = fileRootConflictWords(c);
      if (k) L.push(`DATES DISAGREE: ${k}`);
    }
    if (fileRootsDisagree(ev)) L.push(`MORE THAN ONE ROOT: ${DISAGREE_WORDS}`);
    const twoTx = fileTxConflictLines(ev);
    if (twoTx.length) L.push(`MORE THAN ONE TRANSACTION: ${twoTx[0]}`, ...twoTx.slice(1));
    for (const r of ev.registry.registryRoots ?? [])
      L.push(`- VeilCore's registry gave the holder's browser another root for this batch: ${r}.`);
    L.push(
      fileDating(ev).tx
        ? 'To date the record: in the folder, check on Midnight that the transaction it names wrote its batch root (README steps below, and verify.html), and check its stamp files with the tools named below. Only what you check yourself dates anything.'
        : 'To date the record: in the folder, check its stamp files with the tools named below (the backup file names no Midnight transaction). Only what you check yourself dates anything.',
    );
    L.push(DATE_RULE_WORDS);
  }
  const tsa = ev.batch?.rfc3161?.available ? ev.batch.rfc3161 : null;
  const conflict = tokenConflictOf(ev.batch);
  if (ev.batch && (bitcoin || tsa)) {
    L.push('');
    L.push('THE DATES');
    L.push(
      `The batch root is dated ${[bitcoin ? 'on Bitcoin (OpenTimestamps)' : null, tsa ? 'by a Time Stamping Authority (RFC 3161)' : null, anchor ? 'on Midnight' : null].filter(Boolean).join(', ')}. Each is separate. ${bitcoin || tsa ? `${[bitcoin ? 'The Bitcoin stamp' : null, tsa ? (bitcoin ? 'the timestamp token' : 'The timestamp token') : null].filter(Boolean).join(' and ')} can be checked with standard public tools, by anyone, without VeilCore or Midnight.` : ''}`,
    );
    // Which date to rely on (RSA review, 29 Nov 2026): a ledger date outranks a token's.
    L.push(DATE_RULE_WORDS);
    if (tsa && !bitcoin && !anchor) L.push(TOKEN_ONLY_WORDS);
    else if (tsa && ledgerTimesOf(ev.batch).length === 0) L.push(NOT_COMPARED_WORDS);
  }
  if (conflict) {
    L.push('');
    L.push(`DATES DISAGREE: ${disagreeWords(conflict.tokenAt, conflict.ledgerAt)}`);
  }
  if (ev.batch?.rfc3161?.leftOut) {
    L.push('');
    L.push(`LEFT OUT: ${LEFT_OUT_WORDS}`);
  }
  if (lockedParents > 0) {
    L.push('');
    L.push(
      `${lockedParents} of this record's linked parents ${lockedParents === 1 ? 'is' : 'are'} the holder's own record${lockedParents === 1 ? '' : 's'}, locked in the browser this bundle was made in (sealed with a key it doesn't have), so ${lockedParents === 1 ? 'it is' : 'they are'} left out. The parents' names as sealed in this record are in it.`,
    );
  }
  const since = [keptAnchorLine(ev), otherContractLine(ev), otherRootLine(ev), asideRootsLine(ev)].filter(Boolean);
  if (since.length) {
    L.push('');
    L.push(`WHAT THE REGISTRY NAMED SINCE: ${since.join(' ')}`);
  }
  const fromFile = ev.registry.source === 'backup-file' && fileRoots.length > 0;
  const fileNote = fromFile ? fileDatingNote(ev) : null;
  if (fileNote) {
    L.push('');
    L.push(fileNote);
  } else if (test && !fromFile) {
    L.push('');
    L.push(
      anchor
        ? `This record is dated on ${networkWords(anchor.network)}. A test network can be reset and its dates carry no weight: treat this as practice data.`
        : ev.batch
          ? "When this bundle was made, VeilCore's registry had given the browser that made it no Midnight transaction for the batch in a form this bundle can use. So no Midnight transaction here dates the record."
          : 'This record is not dated on any network yet. Until it is, nothing here dates it.',
    );
  }
  L.push('');
  if (subject === 'document') {
    L.push(...documentFileLines(ev));
  } else {
    L.push(`TIED TO THE ${subject.toUpperCase()}`);
    L.push(...tiedToPlantLines(ev, sigs, dnaReportDatedBy));
  }
  L.push('');
  L.push('HOW TO CHECK IT (nothing from VeilCore needed)');
  L.push(CHECK_YOURSELF);
  L.push(
    '1. Open verify.html in Chrome or Firefox (double-click it). It works offline. It should say "The files agree with each other", "Proof code matches" and "Proof leads to the batch root". If it says "Don\'t use this to date the record", stop there: the files have been changed.',
  );
  const lookup =
    ev.batch && anchor ? anchorLookup(anchor, ev.batch.root, undefined, ev.registry.source === 'backup-file') : null;
  if (ev.batch && tx && lookup) {
    L.push('2. Date it on Midnight. These are the same steps verify.html shows:');
    midnightSteps(lookup).forEach((step, i) => L.push(`   ${String.fromCharCode(97 + i)}. ${step}`));
  } else if (ev.batch) {
    L.push(
      "2. Date it on Midnight: when this bundle was made, VeilCore's registry had given the browser that made it no Midnight transaction for the batch in a form this bundle can use. Download a new bundle later.",
    );
  } else if (ev.registry.fileRoots?.length) {
    L.push(
      "2. Date it, from each folder made from the holder's backup file (not confirmed; only what you check yourself dates anything):",
    );
    for (const c of ev.registry.fileRoots) {
      const a = isObject(c.anchor) ? anchorLookup(c.anchor, c.root, undefined, true) : null;
      L.push(`   ${c.folder} (batch root ${c.root}):`);
      if (a) midnightSteps(a).forEach((step, i) => L.push(`     ${String.fromCharCode(97 + i)}. ${inFolder(step, c)}`));
      else L.push('     The backup file names no Midnight transaction for this batch.');
      if (c.opentimestamps.available)
        L.push(
          c.opentimestamps.status === 'bitcoin'
            ? '     Bitcoin: in that folder, ots verify root.bin.ots (it stamps root.bin).'
            : '     Bitcoin: in that folder, first run ots upgrade root.bin.ots (it needs the internet once), then ots verify root.bin.ots (it stamps root.bin).',
        );
      if (c.tokens)
        L.push(
          `     Time Stamping Authority: in that folder, openssl ts -verify -data root.bin -in ${tstNames(c.tokens)[0]} -token_in -CAfile <the authority's certificate chain>.`,
        );
    }
  } else {
    L.push("2. Date it: the record isn't in a batch yet. Download a new bundle once it is.");
  }
  if (ev.batch?.earlierAnchors && ev.batch.earlierAnchors.length) {
    for (const a of ev.batch.earlierAnchors) {
      L.push(
        `   Earlier, the same root was recorded on ${networkWords(a.network)} in transaction ${String(a.txHash)}. A later one took its place; both are listed in proof/anchors.json.`,
      );
    }
  }
  if (bitcoin) {
    const reported =
      bitcoin.status === 'bitcoin'
        ? `in Bitcoin block ${isNumber(bitcoin.bitcoinBlockHeight) ? bitcoin.bitcoinBlockHeight : '(not given)'}`
        : 'pending, not yet in a Bitcoin block';
    L.push('3. Bitcoin (a second, separate date):');
    bitcoinSteps(bitcoin.status !== 'bitcoin').forEach((step, i) =>
      L.push(`   ${String.fromCharCode(97 + i)}. ${step}`),
    );
    L.push(
      `   ${ev.registry.source === 'backup-file' ? "The holder's backup file says" : "VeilCore's registry reported"} the stamp as ${reported}${stampReportedWhen(ev, "the holder's")}. verify.html reads the stamp file itself and says what it shows.`,
    );
    if (bitcoin.headersFile === BITCOIN_HEADERS_FILE)
      L.push(
        `   ${BITCOIN_HEADERS_FILE} carries the stamped block's header and the headers linking it to a Bitcoin block verify.html pins. verify.html checks, with no network, that the block holds the stamp's value, has Bitcoin's proof of work, and links to that block.`,
      );
  }
  if (tsa) {
    L.push(`${bitcoin ? '4' : '3'}. A Time Stamping Authority (another separate date):`);
    tsaSteps({ ...tsa, fromBackupFile: ev.registry.source === 'backup-file', conflict: !!conflict }).forEach(
      (step, i) => L.push(`   ${String.fromCharCode(97 + i)}. ${step}`),
    );
  }
  L.push('');
  L.push('WHAT EACH FILE IS');
  for (const f of fileList(ev, !!bitcoin)) L.push(`- ${f.path}: ${f.what}`);
  for (const c of fileRoots) L.push(`- ${c.folder}/: ${fileRootFileWords(c)}`);
  L.push('');
  const tsaStep = tsa ? (bitcoin ? '4' : '3') : null;
  const otherSteps = [bitcoin ? '3' : null, conflict ? null : tsaStep].filter(Boolean);
  L.push(
    `WHAT THIS PROVES, once step 2${otherSteps.length ? ` or step ${otherSteps.join(' or step ')}` : ''} checks out`,
  );
  const fd = fileDating(ev);
  const fileWays = [
    fd.tx ? 'the Midnight transaction a folder names' : null,
    fd.ots ? 'a Bitcoin block' : null,
    fd.tokens
      ? "the time a token states, if it is no more than 24 hours before that folder's Bitcoin or Midnight date"
      : null,
  ].filter(Boolean);
  L.push(
    fromFile
      ? `- This record existed, unchanged, by the date that check gives (${fileWays.join(', or ') || 'none yet'}). Whoever had it sealed held this record by that date.`
      : `- This record existed, unchanged, by the date of that transaction${[
          bitcoin ? 'Bitcoin block' : null,
          tsa && !conflict ? 'the time the token states' : null,
        ]
          .filter(Boolean)
          .map((x) => ` (or ${x})`)
          .join('')}. Whoever had it sealed held this record by that date.`,
  );
  if (ev.key) L.push("- The record named this key when it was sealed, so the key can't have been swapped since.");
  for (const s of sigs) L.push(`- ${s.text}`);
  L.push('');
  L.push('WHAT THIS DOES NOT PROVE');
  L.push(
    subject === 'document'
      ? "- That the document is genuine, that the issuer named in it issued it, or that what it says is true. The title, type, issuer and dates are the holder's own statements."
      : '- That anything the record says is true: the name, who bred it, the stated date. The breeder wrote those.',
  );
  L.push(`- Who holds the ${subject} or the record now.`);
  L.push("- That a signing key belongs to the lab it names. VeilCore doesn't vouch for anyone.");
  if (sigs.some((s) => s.ok && s.type === 'laboratory-report')) L.push(`- What the sample was. ${LAB_SAMPLE}`);
  if (fromFile)
    L.push(
      `- Any date at all until ${[fd.tx ? "you find a folder's batch root in the transaction that folder names" : null, fd.ots || fd.tokens ? `a folder's ${[fd.ots ? 'Bitcoin stamp' : null, fd.tokens ? 'timestamp token' : null].filter(Boolean).join(' or ')} checks` : null].filter(Boolean).join(', or ') || 'one of these batch roots is dated'}. ${fd.tx ? "The holder's backup file names the transaction; it has not been checked on the chain for you." : "The holder's backup file names no Midnight transaction for this record."}`,
    );
  else
    L.push(
      `- Any date at all until you find the batch root in the named transaction${bitcoin ? ' (or the Bitcoin stamp checks)' : ''}. ${ev.registry.source === 'backup-file' ? "The holder's backup file named" : "VeilCore's registry reported"} the transaction${anchor && utcWords(anchor.anchoredAt) ? `, and its time as ${utcWords(anchor.anchoredAt)}` : ''}; it has not been checked on the chain for you.`,
    );
  if (ev.labReport) {
    L.push(
      `- When the lab report was saved to the ${subject}. That came after sealing and isn't inside the record's proof code, so the batch doesn't date it.`,
    );
  }
  const firstSeen = utcWords(ev.registry.firstSeen);
  if (firstSeen)
    L.push(`- The registry first saw this record at ${firstSeen}. That is the registry's own clock, its word only.`);
  L.push(
    `- The sealing time in the record (${utcWords(ev.record.sealedAtDeviceClock) ?? ev.record.sealedAtDeviceClock}) is the holder's device clock, the holder's word only.`,
  );
  L.push('');
  L.push('FOR TECHNICAL READERS');
  L.push(
    '- H(tag, a, b, ...) below is SHA-256 over the tag padded with zero bytes to 32 bytes, then each 32-byte value in turn (spec section 3.6.1).',
  );
  L.push(
    ev.record.fingerprintAlgorithm === KEY_BOUND_ALGORITHM
      ? '- Proof code: this record names its own key, so it is H("veilcore:v1:keyrecord", keyBinding, contentHash), where contentHash is the SHA-256 of record/sealed-fields.canonical.json (spec sections 3.6.1 and 4.4).'
      : '- Proof code: the SHA-256 of record/sealed-fields.canonical.json, the canonical JSON of the sealed fields (spec section 4.4).',
  );
  L.push(
    '- Proof: start from SHA-256 of the text "00" + proof code; at each step take SHA-256 of "01" + left + right (hex text, the sibling on the side the step names); the result must be the batch root (spec section 5.4).',
  );
  if (ev.key)
    L.push(
      '- Key: keyBinding = H("veilcore:v1:keybind", identity, keySalt), from key/key-binding.json; it must equal the keyBinding in the sealed fields.',
    );
  if (ev.labReport)
    L.push(
      '- Lab report pairing: H("veilcore:v1:commit", SHA-256 of the lab report file) is the pairing code (spec section 3.7).',
    );
  if (ev.labReport?.pairBinding)
    L.push(
      '- On a check link: when the holder shares whether a DNA report is saved, the registry shows only H("veilcore:v1:dnapair", SHA-256 of the lab report file, proof code, pairSalt), the pairBinding in lab/lab-report-pairing.json, never the SHA-256. The holder\'s check link carries pairSalt after #ds=. With the file and that link anyone can recompute it; without them nobody can tell which file it is, or whether they hold the same one.',
    );
  // Rule 10 (docs/contract-v2.md 3.1): one call across every pinned contract, decoded by the
  // version of the contract called. Not for a contract that isn't VeilCore's: nothing dates it.
  if (tx && lookup?.onList !== false)
    L.push(
      `- Reading the batch root from Midnight yourself: ask a Midnight indexer (GraphQL) for transactions(offset: { hash: "${tx}" }) with block { height timestamp } and, on a RegularTransaction, transactionResult { status } and contractActions { address state ... on ContractCall { entryPoint } }. The transaction must have status SUCCESS and exactly one call on ${lookup?.pinned.length ? "all of VeilCore's contracts together (step 2 lists them), with entryPoint anchorBatch, on the contract step 2 names" : 'the contract above, with entryPoint anchorBatch'}. Decode that call's state with ${lookup?.pinned.length ? "the compiled contract of that contract's version" : "VeilCore's compiled contract"} (its ledger) and read lastBatchRoot: it must be the batch root. Any indexer for that Midnight network will do: your own (Midnight's documentation says how to run one) or a provider's. Midnight's preprod and main networks have no public indexer that works without a key; Blockfrost served both through 2026, takes no new accounts since 1 December 2026, and is closing.`,
    );
  if (tx && checkScriptFor(ev))
    L.push(
      `- Reading the batch root from Midnight with one command, no VeilCore server: in the proof folder, run npm install --save-exact ${CONTRACTS_PACKAGE} and then node check-on-midnight.mjs, and paste the address of a Midnight ${anchor && isString(anchor.network) ? anchor.network : ''} indexer when it asks (your own or a provider's; a Blockfrost project id works too while Blockfrost serves that network, but Blockfrost takes no new accounts since 1 December 2026 and is closing); it hides what you paste, because an address can carry a key. Never type the address or an id after the command: your shell keeps it in its history. It uses VeilCore's published checking code, so read it first if that matters. It prints "accepted": true and the block when the transaction wrote this root (exit 0); "accepted": false and the reason when the indexer was asked and the answer is no, which is a different root, no such transaction, a transaction that failed, or one that is not a single anchorBatch call on a VeilCore contract (exit 1); and one sentence of its own when nothing could be checked, because no address was given, the address was refused, or the indexer could not be asked or its answer could not be used (exit 2). It never prints the address or any part of it that can be a key (the host name, anything before "@", query and "#" values, and every part of the path except api, graphql, ws and a version), nor a Blockfrost project id.`,
    );
  if (bitcoin)
    L.push(
      '- Bitcoin stamp: proof/root.bin.ots starts from SHA-256 of proof/root.bin; its steps end on the merkle root of the Bitcoin block it names.',
    );
  for (const c of fromFile ? fileRoots : []) {
    const a = fileRootAnchor(c);
    if (a && c.files.includes(`${c.folder}/check-on-midnight.mjs`) && anchorLookup(a, c.root)?.onList !== false)
      L.push(
        `- Reading the batch root from Midnight with one command, no VeilCore server: in ${c.folder}, run npm install --save-exact ${CONTRACTS_PACKAGE} and then node check-on-midnight.mjs, and paste the address of a Midnight ${String(a.network)} indexer when it asks (your own or a provider's; a Blockfrost project id works too while Blockfrost serves that network, but Blockfrost takes no new accounts since 1 December 2026 and is closing); it hides what you paste, because an address can carry a key. Never type the address or an id after the command: your shell keeps it in its history. It uses VeilCore's published checking code, so read it first if that matters. It prints "accepted": true and the block when the transaction wrote this root (exit 0); "accepted": false and the reason when the indexer was asked and the answer is no, which is a different root, no such transaction, a transaction that failed, or one that is not a single anchorBatch call on a VeilCore contract (exit 1); and one sentence of its own when nothing could be checked, because no address was given, the address was refused, or the indexer could not be asked or its answer could not be used (exit 2). It never prints the address or any part of it that can be a key (the host name, anything before "@", query and "#" values, and every part of the path except api, graphql, ws and a version), nor a Blockfrost project id.`,
      );
    if (c.opentimestamps.available)
      L.push(
        `- Bitcoin stamp: ${c.folder}/root.bin.ots starts from SHA-256 of ${c.folder}/root.bin; its steps end on the merkle root of the Bitcoin block it names.`,
      );
  }
  return wrap(L.join('\n')) + '\n';
};

/** The spec sections the checks follow, from the spec this site serves. */
export const specSectionsText = (spec: string = DOCS.spec.md): string => {
  const lines = spec.split('\n');
  const heading = /^(#{2,4}) (\d+(?:\.\d+)*)\b/;
  const wanted = ['3.6.1', '3.7', '4.4', '5', '7', '9'];
  const out: string[] = [];
  out.push(lines[0] ?? '# The VeilCore Record Format');
  const version = lines.find((l) => /^Version /.test(l));
  if (version) out.push('', version);
  out.push(
    '',
    `Sections copied from SPEC.md at commit ${DOCS_COMMIT} of the VeilCore SDK (${DOCS_VERSION}). The whole text: ${REPO_VIEW}/SPEC.md`,
  );
  for (const want of wanted) {
    const start = lines.findIndex((l) => heading.exec(l)?.[2] === want);
    if (start < 0) continue;
    const level = (heading.exec(lines[start]) as RegExpExecArray)[1].length;
    let end = start + 1;
    while (end < lines.length) {
      const m = /^(#{1,6}) /.exec(lines[end]);
      if (m && m[1].length <= level) break;
      end++;
    }
    out.push('', '---', '', ...lines.slice(start, end));
  }
  return (
    out
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd() + '\n'
  );
};

// ---- the zip -------------------------------------------------------------------------------

export const bundleFolder = (recordId: string): string => `${safeFileName(recordId)}-evidence`;

const json = (v: unknown): Uint8Array => strToU8(JSON.stringify(v, null, 2) + '\n');
const text = (s: string): Uint8Array => strToU8(s);

/** Every file in the bundle, by path inside the zip. */
export const bundleFiles = async (
  ev: Evidence,
  gathered: Gathered,
  options: EvidenceOptions,
): Promise<Record<string, Uint8Array>> => {
  const dir = bundleFolder(ev.record.id);
  const files: Record<string, Uint8Array> = {};
  const add = (path: string, bytes: Uint8Array) => {
    files[`${dir}/${path}`] = bytes;
  };
  const sigs = await signatureLines(
    ev.signatures,
    ev.record.fingerprint,
    ev.labReport?.fileSha256,
    subjectOf(ev.record.sealedFields),
    ev.labReport?.labSalt,
  );
  const ots = ev.proof && ev.batch && gathered.ots && ev.batch.opentimestamps.available ? gathered.ots : null;
  add('README.txt', text(readmeText(ev, sigs, ots !== null, options.dnaReportDatedBy, options.lockedParents)));
  const headers =
    ots && gathered.bitcoinHeaders && ev.batch?.opentimestamps.headersFile === BITCOIN_HEADERS_FILE
      ? gathered.bitcoinHeaders
      : null;
  add('verify.html', text(verifyPageHtml(ev, ots, headers)));
  add('evidence.json', json(ev));
  add('record/sealed-fields.json', json(ev.record.sealedFields));
  add('record/sealed-fields.canonical.json', text(ev.record.canonical));
  add('record/proof-code.txt', text(`${ev.record.fingerprint}\n`));
  if (ev.proof && ev.batch) {
    add('proof/inclusion-proof.json', json(ev.proof));
    add('proof/batch-root.txt', text(`${ev.batch.root}\n`));
    add(
      'proof/root.bin',
      Uint8Array.from(ev.batch.root.match(/../g) ?? [], (b) => parseInt(b, 16)),
    );
    add(
      'proof/anchors.json',
      json({
        note: `As ${reporterWords(ev.registry.source)} ${ev.registry.source === 'backup-file' ? 'says, not confirmed' : 'reported them'}. Look each transaction up on the named network: find the batch root in it.`,
        batchId: ev.batch.batchId,
        batchRoot: ev.batch.root,
        current: ev.batch.anchor,
        earlier: ev.batch.earlierAnchors ?? 'not reported by this registry',
        opentimestamps: ev.batch.opentimestamps,
        rfc3161: ev.batch.rfc3161 ?? { available: false },
      }),
    );
    if (ots) add('proof/root.bin.ots', ots);
    if (headers) add(BITCOIN_HEADERS_FILE, json(headers));
    if (gathered.tst && ev.batch.rfc3161?.available) add('proof/root.tst', gathered.tst);
    const script = checkScriptFor(ev);
    if (script) add('proof/check-on-midnight.mjs', text(script));
  }
  // Each root the backup file gives for the record, in its own folder with all its files.
  (ev.registry.fileRoots ?? []).forEach((c, i) => {
    const g = gathered.fileRoots?.[i];
    if (!g) return;
    const at = (f: string) => `${c.folder}/${f}`;
    add(at('inclusion-proof.json'), json(c.proof));
    add(at('batch-root.txt'), text(`${c.root}\n`));
    add(
      at('root.bin'),
      Uint8Array.from(c.root.match(/../g) ?? [], (x) => parseInt(x, 16)),
    );
    if (g.ots) add(at('root.bin.ots'), g.ots.bytes);
    tstNames(g.tsts.length).forEach((n, k) => add(at(n), g.tsts[k]));
    const anchor = isObject(c.anchor) ? c.anchor : null;
    const script = checkScriptFor({
      ...ev,
      batch: {
        batchId: c.batchId,
        root: c.root,
        anchor,
        earlierAnchors: null,
        opentimestamps: { available: false, status: 'none' },
        rfc3161: { available: false },
      },
    });
    if (script) add(at('check-on-midnight.mjs'), text(script));
  });
  if (ev.labReport) {
    add('lab/lab-report-pairing.json', json(ev.labReport));
    if (options.labFile && ev.labReport.fileIncluded) {
      // lab/report/ holds only this file, so it can't replace another file in the bundle.
      if (files[`${dir}/${ev.labReport.fileIncluded}`])
        throw new BundleRefusal('The bundle couldn’t be made. Nothing was downloaded.');
      add(ev.labReport.fileIncluded, options.labFile.bytes);
    }
  }
  for (const d of ev.documentFiles ?? []) {
    const picked = options.documentFiles ? await findBytes(options.documentFiles, d.sha256) : undefined;
    if (!picked || files[`${dir}/${d.path}`])
      throw new BundleRefusal('The bundle couldn’t be made. Nothing was downloaded.');
    add(d.path, picked);
  }
  if (ev.signatures.length) add('lab/signatures.json', json(ev.signatures));
  if (ev.key) add('key/key-binding.json', json(ev.key));
  add('spec/SPEC-sections.md', text(specSectionsText()));
  add(EXAMINER_FILE, text(examinerSummaryHtml(ev, sigs, ots !== null)));
  // Last: it lists every other file with its SHA-256.
  const others = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.slice(dir.length + 1), v]));
  add(DECLARATION_FILE, text(await declarationText(ev, sigs, ots !== null, others)));
  return files;
};

/** The zip itself. */
export const zipFiles = (files: Record<string, Uint8Array>, at: Date = new Date()): Uint8Array =>
  zipSync(Object.fromEntries(Object.entries(files).map(([p, b]) => [p, [b, { mtime: at }]])), { level: 6 });

export const bundleName = (recordId: string): string => `${bundleFolder(recordId)}.zip`;

/** Gather, check, build and download. Returns words for the holder on any refusal. */
export const downloadEvidenceBundle = async (
  record: StrainRecord,
  keys: RecordKeys | undefined,
  options: EvidenceOptions,
): Promise<{ ok: true; name: string; source: Gathered['source'] } | { error: string }> => {
  const first = options.fromBackupFile
    ? ((await gatherFromFile(record, options.fromBackupFile)) ?? { error: NOTHING_IN_FILE })
    : await gatherEvidence(record);
  if ('error' in first) return first;
  const gathered = options.bitcoinHeaders ? await withBitcoinHeaders(first) : first;
  // The sample details on this plant's deliveries: the holder's own, from the registry.
  // None (an older registry, no network) leaves them out; nothing else depends on them.
  const deliveries = options.deliveries ?? (await sentByMe());
  let zip: Uint8Array;
  try {
    const ev = await buildEvidence(record, gathered, { ...options, deliveries }, keys);
    zip = zipFiles(await bundleFiles(ev, gathered, options), options.now ?? new Date());
  } catch (e) {
    return { error: e instanceof BundleRefusal ? e.message : 'The bundle couldn’t be made. Nothing was downloaded.' };
  }
  const name = bundleName(record.id);
  const url = URL.createObjectURL(new Blob([zip as unknown as BlobPart], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, name, source: gathered.source };
};
