// The sponsor's own wallet: built from SPONSOR_SEED, synced with the chain, and used for
// one thing — adding a DUST fee payment to a transaction someone else already sealed.
//
// The visitor's part is never changed. balanceFinalizedTransaction builds a SEPARATE fee
// transaction and merges it with the sealed one; a merge refuses a second contract call,
// so the sponsor could not slip one in even if it tried.
//
// Sync progress is saved on the service's volume (STATE_DIR) so a restart resumes
// instead of reading the chain from the start. The file is encrypted with a key derived
// from the seed: it is no more secret than the seed, which sits next to it. It records the
// ledger the network was on when it was saved: progress saved before Midnight's Ledger 9 fork
// is not resumed on a forked network (Midnight: drop cached DUST tree indices when crossing
// the fork), it is set aside and the wallet syncs from the start.
//
// Fees: wallet SDK 2 prices every fee (estimateTransactionFee, calculateTransactionFee and
// balancing) with the ledger parameters of the latest block it has synced, as the indexer
// serves them (dust wallet RunningV1Variant/RunningV2Variant, `blockData.ledgerParameters`),
// not with a configured copy. So Ledger 9's fee floor (min block price 10) is what it charges
// once the chain is on Ledger 9. Only the margin settings below are this service's.
//
// SPDX-License-Identifier: Apache-2.0

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import * as Rx from 'rxjs';
import * as Ledger8 from '@midnightntwrk/ledger-v8';
import { DustSecretKey, LedgerParameters, Transaction, ZswapSecretKeys } from '@midnightntwrk/ledger-v9';
import type { Era } from './fork.js';
import { WalletFacade, type FacadeState } from '@midnightntwrk/wallet-sdk-facade';
import type { FinalizedTx } from '@midnightntwrk/wallet-sdk-abstractions';
import {
  DustAddress,
  DustWallet,
  HDWallet,
  InMemoryTransactionHistoryStorage,
  PublicKey,
  Roles,
  ShieldedWallet,
  UnshieldedWallet,
  WalletEntrySchema,
  createKeystore,
  mergeWalletEntries,
} from '@midnightntwrk/wallet-sdk';
import type { UnboundTx } from '@midnight-ntwrk/midnight-js-types';
import type { SealedTx } from './policy.js';
import { NotSentError, type PayingWallet } from './sponsor.js';
import { log } from './log.js';
import { indexerName, isBuiltInIndexer } from './config.js';
import { Limited, readEvents, readUnshielded, type EventList } from './event-reader.js';
import { createUpstreamCheck } from './upstream-check.js';
import { describeError, errorChain, type ErrorLink } from './error-chain.js';
import { preflight, type Preflight, type TxFacts } from './preflight.js';
import { StallTracker, type SyncPart } from './sync-stall.js';

type Keystore = ReturnType<typeof createKeystore>;

export type RoleSeeds = { readonly shielded: Uint8Array; readonly unshielded: Uint8Array; readonly dust: Uint8Array };

/**
 * The three role keys of a Midnight HD wallet from its master seed: account 0, index 0,
 * roles Zswap (shielded), NightExternal (unshielded) and Dust. This is what testkit-js's
 * WalletSeeds.fromMasterSeed does, done here so the process holding the seed does not
 * load test infrastructure; wallet-seeds.test.ts checks the two give identical bytes,
 * keys and addresses.
 */
export const deriveRoleSeeds = (seedHex: string): RoleSeeds => {
  if (!/^(?:[0-9a-fA-F]{2})+$/.test(seedHex)) throw new Error('The master seed must be hex.');
  const hd = HDWallet.fromSeed(Buffer.from(seedHex, 'hex'));
  if (hd.type !== 'seedOk') throw new Error('Invalid seed: failed to create HD wallet');
  try {
    const at = (role: (typeof Roles)[keyof typeof Roles]): Uint8Array => {
      const r = hd.hdWallet.selectAccount(0).selectRole(role).deriveKeyAt(0);
      if (r.type !== 'keyDerived') throw new Error(`Key derivation out of bounds for role ${role}`);
      return Uint8Array.from(r.key); // a copy, so clearing the HD wallet cannot touch it
    };
    return { shielded: at(Roles.Zswap), unshielded: at(Roles.NightExternal), dust: at(Roles.Dust) };
  } finally {
    hd.hdWallet.clear();
  }
};

/**
 * The link of an error chain that is the node's "1010: Invalid Transaction", or undefined.
 *
 * Read link by link (error-chain.ts). The wallet SDK's submitTransaction rejects with Effect's
 * FiberFailure ("Transaction submission error", no `cause`); the node's answer is further down,
 * inside the Effect Cause. Reading only `message` and `cause` missed it, so every refusal was
 * taken for "may have been sent". "1010" and "Invalid Transaction" must be in the same link
 * (a WebSocket close code 1010 elsewhere in the chain is not a refusal).
 */
const refusalLink = (e: unknown): ErrorLink | undefined =>
  errorChain(e).find(
    (l) =>
      /\b1010\b.*Invalid Transaction|Invalid Transaction.*\b1010\b/i.test(l.message) ||
      (l.code === '1010' && /Invalid Transaction/i.test(l.message)),
  );

/** The node's "1010: Invalid Transaction": never admitted, so it cannot land. The custom error number, or 'none'. */
export const nodeRefusal = (e: unknown): string | undefined => {
  const l = refusalLink(e);
  if (l === undefined) return undefined;
  return /Custom error:\s*(\d+)/i.exec(l.message)?.[1] ?? 'none';
};

/** Custom error 171, OutOfDustValidityWindow: the indexer is behind. Wait, then rebuild. */
export const isStaleDustTime = (e: unknown): boolean => nodeRefusal(e) === '171';

const isStrictlyComplete = (progress: unknown): boolean =>
  typeof progress === 'object' &&
  progress !== null &&
  typeof (progress as { isStrictlyComplete?: unknown }).isStrictlyComplete === 'function' &&
  (progress as { isStrictlyComplete: () => boolean }).isStrictlyComplete();

/** Each wallet's progress and whether it has finished, for the stall tracker (sync-stall.ts). */
const syncParts = (s: FacadeState): SyncPart[] =>
  [s.shielded.progress, s.dust.progress, s.unshielded.progress].map((progress) => ({
    progress,
    complete: isStrictlyComplete(progress),
  }));

export const isFacadeSynced = (s: FacadeState): boolean =>
  isStrictlyComplete(s.shielded.progress) &&
  isStrictlyComplete(s.dust.progress) &&
  isStrictlyComplete(s.unshielded.progress);

/**
 * `era`: the ledger the network was on when this was saved (absent in files from before it was recorded).
 * `indexer`: which indexer's numbering the progress is in (indexerId; absent in files from before it was).
 */
type Saved = { shielded: string; unshielded: string; dust: string; era?: Era; indexer?: string };

/** A short name for an indexer: a hash of its host without the key (config.ts indexerName). */
export const indexerId = (address: string): string =>
  createHash('sha256').update(`veilcore:indexer:${indexerName(address)}`).digest('hex').slice(0, 12);

/**
 * Encrypted sync progress on the volume, one file per indexer: a saved place is a number in that
 * indexer's own list, and means nothing in another's.
 *
 * The indexers the sponsor always knew (Blockfrost's, Midnight's own) keep the file name they have
 * always had, so an older build put back (a rollback) finds it where it looks. Any other has its
 * indexerId in the name, and never touches that file: going back to the old provider carries on
 * from where the old provider's progress was left.
 */
class ProgressFile {
  readonly path: string;
  /** The file name from before there was one for each indexer. */
  private readonly first: string;
  private readonly key: Buffer;
  /** Whether this run has read or written the file. */
  private had = false;
  constructor(
    dir: string,
    network: string,
    seed: string,
    /** indexerId, and whether it is one of the indexers that keep the first file name. */
    private readonly indexer?: { readonly id: string; readonly builtIn: boolean },
    /** SPONSOR_CARRY_PROGRESS: start a new indexer from progress noted as another's. */
    private readonly carry = false,
  ) {
    const id = createHash('sha256').update(`veilcore:sponsor-wallet-state:${network}:${seed}`).digest();
    this.key = createHash('sha256').update(Buffer.concat([Buffer.from('veilcore:sponsor-state-key:'), id])).digest();
    const name = `wallet-${network}-${id.toString('hex').slice(0, 16)}`;
    this.first = join(dir, `${name}.bin`);
    this.path = indexer && !indexer.builtIn ? join(dir, `${name}-${indexer.id}.bin`) : this.first;
  }

  /**
   * The progress to resume on this indexer: its own. A new indexer with none yet takes the first
   * file's when that one does not say whose it is (written before it was noted: it may well be this
   * one's, and is never dropped for not saying), or when it is another's and SPONSOR_CARRY_PROGRESS
   * says the two number alike. It is copied, not moved, and not a second time after it was set aside.
   */
  read(): Saved | undefined {
    const own = this.load(this.path);
    this.had = own !== undefined;
    if (own) return own;
    if (this.path === this.first || this.wasSetAside()) return undefined;
    const first = this.load(this.first);
    if (!first) return undefined;
    if (!this.mine(first) && !this.carry) {
      log('info', 'wallet: the saved sync progress was made on another indexer, so it is left as it is; syncing from the start on this one');
      return undefined;
    }
    log('info', 'wallet: starting this indexer from the progress made before; that file is left as it is', { noted: first.indexer !== undefined });
    return first;
  }
  private mine(s: Saved): boolean {
    return s.indexer === undefined || this.indexer === undefined || s.indexer === this.indexer.id;
  }
  private wasSetAside(): boolean {
    try {
      return readdirSync(dirname(this.path)).some((f) => f.startsWith(`${basename(this.path)}.stalled-`));
    } catch {
      return false;
    }
  }
  private load(path: string): Saved | undefined {
    let blob: Buffer;
    try {
      blob = readFileSync(path);
    } catch {
      return undefined;
    }
    try {
      // iv, a full 16-byte tag, then at least one byte of ciphertext.
      if (blob.length <= 28) return undefined;
      const iv = blob.subarray(0, 12);
      const tag = blob.subarray(12, 28);
      const d = createDecipheriv('aes-256-gcm', this.key, iv, { authTagLength: 16 });
      d.setAuthTag(tag);
      const parsed = JSON.parse(Buffer.concat([d.update(blob.subarray(28)), d.final()]).toString('utf8')) as Saved;
      return typeof parsed.shielded === 'string' && typeof parsed.unshielded === 'string' && typeof parsed.dust === 'string'
        ? { ...parsed, era: parsed.era === 'v8' || parsed.era === 'v9' ? parsed.era : undefined }
        : undefined;
    } catch {
      return undefined;
    }
  }
  /**
   * Save, unless the file was there and someone has moved it since: that is how an operator sets
   * bad progress aside (docs/ops/outages.md), and a save on the way out would bring it back.
   */
  write(s: Saved): void {
    if (this.had && !existsSync(this.path)) throw new Error('the saved progress was moved aside, so it is not written again; restart to sync from the start');
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.key, iv);
    const noted = this.indexer ? { ...s, indexer: this.indexer.id } : s;
    const body = Buffer.concat([c.update(JSON.stringify(noted), 'utf8'), c.final()]);
    mkdirSync(join(this.path, '..'), { recursive: true });
    writeFileSync(`${this.path}.tmp`, Buffer.concat([iv, c.getAuthTag(), body]), { mode: 0o600 });
    renameSync(`${this.path}.tmp`, this.path);
    this.had = true;
  }
  /** Move the saved progress out of the way (kept, never deleted). The new name, or undefined. */
  setAside(now = Date.now()): string | undefined {
    const to = `${this.path}.stalled-${now}`;
    try {
      renameSync(this.path, to);
      this.had = false; // moved by us: a sync from the start in this same run is saved
      return to;
    } catch {
      return undefined;
    }
  }
}

export type WalletEndpoints = {
  readonly network: string;
  readonly indexer: string;
  readonly indexerWS: string;
  readonly nodeWS: string;
  readonly proofServer: string;
  readonly stateDir: string;
  /**
   * The ledger the network is on now (fork.ts). Saved progress from before the network's
   * Ledger 9 fork is not resumed on a forked network. Undefined: not known, resume as before.
   */
  readonly chainEra?: Era;
  /**
   * SPONSOR_SYNC_ONLY (sync-only.ts): follow the chain and save progress, and nothing else. The
   * wallet is built with nothing that can prove or send, so no code path can.
   */
  readonly syncOnly?: boolean;
  /** SPONSOR_CARRY_PROGRESS: see ProgressFile.read. */
  readonly carryProgress?: boolean;
};

/** A part of the wallet's sync, as its indexer names it. */
export type SyncList = EventList | 'unshieldedTransactions';

/**
 * Is the saved place to blame for a sync that stands still? Asked when nothing has been applied
 * for 30 minutes, to tell progress the wallet can't use from a provider that has gone quiet. Yes:
 *   - the indexer delivers something beyond `applied`, which the wallet then did not apply (also
 *     when it does so and only then says its limit is reached); or
 *   - `applied` is past the end of the indexer's whole list, and the indexer is following the
 *     chain: it will never deliver from there. (One that has fallen behind is only late.)
 * Undefined: its limit was reached before it could tell.
 */
export type Blames = (list: SyncList, applied: bigint) => Promise<boolean | undefined>;
export const askIndexer = (indexer: string, indexerWS: string, address: string, timeoutMs = 20_000): Blames => {
  const upstream = createUpstreamCheck({ indexer, cacheMs: 0 });
  const pastTheEnd = async (end: number | undefined, applied: bigint) =>
    end !== undefined && BigInt(end) < applied && (await upstream()).length === 0;
  const ask: Blames = async (list, applied) => {
    const from = Number(applied);
    if (list === 'unshieldedTransactions') {
      const { ids, highest } = await readUnshielded(indexerWS, address, from, timeoutMs);
      return ids.some((id) => id > from) || pastTheEnd(highest, applied);
    }
    // From the last applied event on (the cursor is inclusive), until one after it comes.
    const got = await readEvents(indexerWS, list, from > 0 ? from : null, Infinity, from + 1, timeoutMs).catch((e: unknown) => {
      if (e instanceof Limited && e.got.length === 0) throw e;
      return e instanceof Limited ? e.got : [];
    });
    if (got.length > 0 || from === 0) return got.some((e) => e.id > from);
    return pastTheEnd((await readEvents(indexerWS, list, null, 1, Infinity, timeoutMs))[0]?.maxId, applied);
  };
  return (list, applied) => ask(list, applied).catch((e: unknown) => (e instanceof Limited ? undefined : false));
};
/** So many answers in a row, this far apart, before the progress is blamed: one could be a provider just back. */
const BLAME_ANSWERS = 3;
const BLAME_EVERY_MS = 5 * 60_000;

/** What every refused call says on a sync-only wallet. Nothing was made, proved or sent. */
export const SYNC_ONLY_REFUSAL = 'This sponsor only syncs its wallet (SPONSOR_SYNC_ONLY). It never pays, proves or sends anything.';

/**
 * What a sync-only wallet has in place of the wallet SDK's connection to the node for sending
 * and its connection to the proof server: both refuse. The SDK's registration of NIGHT for DUST,
 * its transfers and its fee payments all go through these two, so all of them end here.
 */
export const refusingServices = {
  submissionService: () => ({
    submitTransaction: () => Promise.reject(new Error(SYNC_ONLY_REFUSAL)),
    close: () => Promise.resolve(),
  }),
  provingService: () => ({ prove: () => Promise.reject(new Error(SYNC_ONLY_REFUSAL)) }),
};

/** How far one part of the wallet has read, and how far there is to read (as the indexer last said). */
export type PartProgress = { readonly applied: string; readonly of: string; readonly done: boolean };

/**
 * Whether saved progress can be resumed on a network on `chainEra`: not progress saved before
 * the network's Ledger 9 fork (or by a build that did not record the ledger) once it is on
 * Ledger 9. Midnight's guidance for the crossing is to drop cached DUST tree indices; a fresh
 * sync is the plain way to do that.
 */
export const resumable = (savedEra: Era | undefined, chainEra: Era | undefined): boolean =>
  chainEra !== 'v9' || savedEra === 'v9';

/** Saved progress to resume on a network on `chainEra`, or undefined; progress that cannot be is set aside (kept). */
const openProgress = (progress: ProgressFile, chainEra: Era | undefined): Saved | undefined => {
  const saved = progress.read();
  if (!saved || resumable(saved.era, chainEra)) return saved;
  const kept = progress.setAside();
  log('warn', 'wallet: saved sync progress predates the network’s Ledger 9 fork; set aside, syncing from the start', {
    savedEra: saved.era ?? 'unrecorded',
    chainEra,
    keptAs: kept ?? 'not moved',
  });
  return undefined;
};

/** One line about a sponsored call: which call, its fee, its DUST spends. Never throws. */
const logSponsored = (
  level: 'info' | 'warn',
  msg: string,
  facts: TxFacts,
  feeWithMargin: bigint,
  extra: Record<string, unknown>,
): void => {
  try {
    log(level, msg, {
      circuit: facts.circuits.join(',') || 'unknown',
      feeWithMargin,
      ...(facts.ledgerFeeNoMargin !== undefined ? { ledgerFeeNoMargin: facts.ledgerFeeNoMargin } : {}),
      dustSpends: facts.dustSpends,
      dustPaid: facts.dustPaid,
      ...extra,
    });
  } catch {
    // logging must never change what happens
  }
};

export class FacadeWallet implements PayingWallet {
  private latest: FacadeState | undefined;
  private sub: Rx.Subscription | undefined;
  private saveTimer: NodeJS.Timeout | undefined;
  private stallTimer: NodeJS.Timeout | undefined;
  private readonly stall = new StallTracker();
  private stallWarned = false;
  /** While stalled: how often in a row the saved place was to blame, and when the indexer may be asked next. */
  private blame = { answers: 0, nextAt: 0, asking: false };
  /** The ledger the network is on, as last read (fork.ts); written into saved progress. */
  private era: Era | undefined;

  private constructor(
    readonly facade: WalletFacade,
    private readonly zswap: ZswapSecretKeys,
    private readonly dustKey: DustSecretKey,
    private readonly keystore: Keystore,
    /** The three role seeds the facade starts from (wallet SDK 2 derives both ledgers' keys from them). */
    private readonly seeds: RoleSeeds,
    private readonly progress: ProgressFile,
    /** Whether this run resumed from saved progress (a stall then means that progress is bad). */
    private readonly restored: boolean,
    /** Public addresses of this wallet (not secrets), for the forbidden-wallet check and the logs. */
    readonly addresses: { readonly unshielded: string; readonly dust: string },
    /** Where this wallet's fork schedule starts Ledger 9 (resolveConfiguration's `forks.v9`). */
    readonly forksV9: bigint = 2_000_000n,
    chainEra?: Era,
    /** The network id, for the check before sending (preflight.ts). */
    private readonly network: string = 'undeployed',
    /** The check before sending; tests hand in a stand-in. */
    private readonly check: typeof preflight = preflight,
    /** Built to follow the chain only: paying, proving and sending are refused here too. */
    readonly syncOnly: boolean = false,
    /** Whether the saved place is to blame for a stall (checkStall). */
    private readonly blames: Blames = () => Promise.resolve(false),
  ) {
    this.era = chainEra;
  }

  /** Tests only: a wallet around a stand-in facade, with no keys and no network. */
  static forTests(
    facade: unknown,
    opts: { restored?: boolean; stateDir?: string; chainEra?: Era; network?: string; preflight?: typeof preflight; syncOnly?: boolean; blames?: Blames } = {},
  ): FacadeWallet {
    return new FacadeWallet(
      facade as WalletFacade,
      {} as ZswapSecretKeys,
      {} as DustSecretKey,
      { signData: () => 'signature' } as unknown as Keystore,
      { shielded: new Uint8Array(32), unshielded: new Uint8Array(32), dust: new Uint8Array(32) },
      new ProgressFile(opts.stateDir ?? '/nonexistent', 'test', 'test'),
      opts.restored ?? false,
      { unshielded: '', dust: '' },
      2_000_000n,
      opts.chainEra,
      opts.network ?? 'test',
      opts.preflight ?? (() => ({ ok: 'skipped', facts: { circuits: [], dustSpends: 0, dustPaid: 0n }, why: 'test' })),
      opts.syncOnly ?? false,
      opts.blames,
    );
  }

  /** Tests only: the saved progress (as forTests's wallet keeps it) that build would resume on `chainEra`. */
  static openProgressForTests(stateDir: string, chainEra: Era | undefined): { era?: Era } | undefined {
    return openProgress(new ProgressFile(stateDir, 'test', 'test'), chainEra);
  }

  /** Tests only: write progress as forTests's wallet would have, saved on `era`. */
  static writeProgressForTests(stateDir: string, era: Era | undefined): void {
    new ProgressFile(stateDir, 'test', 'test').write({ shielded: 's', unshielded: 'u', dust: 'd', ...(era ? { era } : {}) });
  }

  /** The ledger the network is on, as last read; saved progress records it. */
  setChainEra(era: Era): void {
    this.era = era;
  }

  /**
   * The network moved to Ledger 9 while this process ran: do not keep resuming progress made
   * on Ledger 8. Set the saved progress aside (kept, renamed), and exit so the platform
   * restarts the service and it syncs from the start, as checkStall does.
   */
  crossedFork(exit: (code: number) => void = (c) => process.exit(c)): void {
    if (this.saveTimer) clearInterval(this.saveTimer);
    if (this.stallTimer) clearInterval(this.stallTimer);
    const kept = this.progress.setAside();
    log('warn', 'wallet: the network moved to Ledger 9 while running; set saved progress aside, restarting to sync from the start', {
      keptAs: kept ?? 'not moved',
    });
    exit(1);
  }

  /** Derive keys and addresses from the seed. Nothing connects to the network yet. */
  static async build(seedHex: string, ep: WalletEndpoints): Promise<FacadeWallet> {
    const seeds = deriveRoleSeeds(seedHex);
    // Wallet SDK 2 needs `forks`, where the chain moves from Ledger 8 to Ledger 9: the SDK's
    // default schedule (Ledger 9 from the version a 2.x node reports). One proof server
    // (PROOF_SERVER_URL) for the network this service is on: 9.0.1 on mainnet and preprod (Ledger 9);
    // 9.0.2 is the next move.
    const config = WalletFacade.resolveConfiguration({
      indexerClientConnection: { indexerHttpUrl: ep.indexer, indexerWsUrl: ep.indexerWS },
      provingServerUrl: new URL(ep.syncOnly ? 'http://127.0.0.1:9' : ep.proofServer),
      networkId: ep.network,
      relayURL: new URL(ep.nodeWS),
      txHistoryStorage: new InMemoryTransactionHistoryStorage(WalletEntrySchema, mergeWalletEntries),
      costParameters: { feeBlocksMargin: 5 },
    } as never) as unknown as Record<string, unknown>;
    // Margins only: the fee itself is priced with the chain's own ledger parameters (top of file).
    const costParameters = {
      additionalFeeOverhead: ep.network === 'undeployed' ? 500_000_000_000_000_000n : 1_000n,
      feeBlocksMargin: 5,
    };
    // Wallet SDK 2: the keystore names its signature kind (ledger 9 keys are tagged).
    const keystore = createKeystore({ kind: 'schnorr', secret: seeds.unshielded }, ep.network as never);
    const progress = new ProgressFile(
      ep.stateDir,
      ep.network,
      seedHex,
      { id: indexerId(ep.indexer), builtIn: isBuiltInIndexer(ep.indexer) },
      ep.carryProgress === true,
    );
    const saved = openProgress(progress, ep.chainEra);

    const shieldedB = ShieldedWallet(config as never);
    const unshieldedB = UnshieldedWallet({
      ...config,
      txHistoryStorage: new InMemoryTransactionHistoryStorage(WalletEntrySchema, mergeWalletEntries),
    } as never);
    const dustB = DustWallet({ ...config, costParameters } as never);

    let parts: { shielded: unknown; unshielded: unknown; dust: unknown } | undefined;
    if (saved) {
      try {
        parts = {
          shielded: shieldedB.restore(saved.shielded),
          unshielded: unshieldedB.restore(saved.unshielded),
          dust: dustB.restore(saved.dust),
        };
        log('info', 'wallet: resuming from saved sync progress');
      } catch (e) {
        log('warn', 'wallet: saved progress unusable; syncing from the start', { error: (e as Error).message });
      }
    }
    const restored = parts !== undefined;
    const p = (parts ??= {
      shielded: await shieldedB.startWithSeed(seeds.shielded),
      unshielded: await unshieldedB.startWithPublicKey(PublicKey.fromKeyStore(keystore)),
      // The generation rates an empty DUST state starts from; the synced chain's own follow.
      dust: await dustB.startWithSeed(seeds.dust, LedgerParameters.initialParameters().dust as never),
    });
    const facade = await WalletFacade.init({
      configuration: config as never,
      shielded: () => p.shielded as never,
      unshielded: () => p.unshielded as never,
      dust: () => p.dust as never,
      ...(ep.syncOnly ? (refusingServices as never) : {}),
    });
    const dustKey = DustSecretKey.fromSeed(seeds.dust);
    const forks = (config as { forks?: { v9?: bigint | number } }).forks;
    return new FacadeWallet(
      facade,
      ZswapSecretKeys.fromSeed(seeds.shielded),
      dustKey,
      keystore,
      seeds,
      progress,
      restored,
      {
        unshielded: keystore.getBech32Address().asString(),
        dust: DustAddress.encodePublicKey(ep.network, dustKey.publicKey),
      },
      BigInt(forks?.v9 ?? 2_000_000),
      ep.chainEra,
      ep.network,
      preflight,
      ep.syncOnly === true,
      askIndexer(ep.indexer, ep.indexerWS, keystore.getBech32Address().asString()),
    );
  }

  /** On a sync-only wallet, the end of every call that would lead to a payment. */
  private refuseIfSyncOnly(): void {
    if (this.syncOnly) throw new NotSentError(SYNC_ONLY_REFUSAL, true);
  }

  /** How far each part has read; undefined before the first state. Chain positions only. */
  syncProgress(): { readonly dust: PartProgress; readonly shielded: PartProgress; readonly unshielded: PartProgress } | undefined {
    const s = this.latest;
    if (!s) return undefined;
    const events = (p: unknown): PartProgress => {
      const x = p as { appliedIndex?: bigint; highestRelevantWalletIndex?: bigint };
      return { applied: String(x.appliedIndex ?? 0n), of: String(x.highestRelevantWalletIndex ?? 0n), done: isStrictlyComplete(p) };
    };
    const u = s.unshielded.progress as unknown as { appliedId?: bigint; highestTransactionId?: bigint };
    return {
      dust: events(s.dust.progress),
      shielded: events(s.shielded.progress),
      unshielded: {
        applied: String(u.appliedId ?? 0n),
        of: String(u.highestTransactionId ?? 0n),
        done: isStrictlyComplete(s.unshielded.progress),
      },
    };
  }

  async start(): Promise<void> {
    // Wallet SDK 2 starts from the seeds and derives each ledger's keys itself, so the wallet
    // reads the chain on both sides of the ledger 9 fork.
    await this.facade.start(this.seeds);
    this.sub = this.facade.state().subscribe({
      next: (s) => {
        this.latest = s;
        this.stall.see(syncParts(s));
      },
      error: (e: unknown) => {
        this.latest = undefined;
        log('error', 'wallet: state stream failed', { error: e instanceof Error ? e.message : String(e) });
      },
    });
    this.saveTimer = setInterval(() => void this.saveProgress(), 120_000);
    this.saveTimer.unref();
    this.stallTimer = setInterval(() => this.checkStall(), 60_000);
    this.stallTimer.unref();
  }

  /** True while the sync has applied nothing for 30 minutes without being synced. */
  syncStalled(): boolean {
    return this.stall.stalled();
  }

  /**
   * A stalled sync that resumed from saved progress. Either that progress is bad (preprod, 10-11
   * Oct 2026: events kept coming and none could be applied) or the provider has gone quiet, and
   * the progress is good. So the indexer is asked (Blames): only when the saved place is to blame
   * three times in a row over ten minutes, and still nothing is applied, is it set aside (kept,
   * renamed), and the process exits so the platform restarts it and it syncs from the start.
   * Otherwise the progress stays and the stall is reported. Exactly once: a run that started
   * from the start has no saved progress to blame, and restarting it again would only loop,
   * so it is reported instead (log and the status page) for the operator. A sync-only sponsor
   * (SPONSOR_SYNC_ONLY) only ever reports it.
   */
  checkStall(exit: (code: number) => void = (c) => process.exit(c)): void {
    if (!this.stall.stalled()) {
      this.stallWarned = false;
      this.blame = { answers: 0, nextAt: 0, asking: false };
      return;
    }
    // A sync-only sponsor may be days into a sync on a small allowance, and nothing waits on it: a
    // provider's bad half hour must not throw that away. It is reported, and the operator decides.
    if (this.restored && !this.syncOnly) this.askWhy();
    if (this.restored && !this.syncOnly && this.blame.answers >= BLAME_ANSWERS) {
      if (this.saveTimer) clearInterval(this.saveTimer); // never write the stuck state back
      if (this.stallTimer) clearInterval(this.stallTimer);
      const kept = this.progress.setAside();
      log('error', 'wallet: sync stalled on saved progress; set it aside, restarting to sync from the start', {
        minutesStill: this.stall.minutesStill(),
        keptAs: kept ?? 'not moved',
      });
      exit(1);
      return;
    }
    if (!this.stallWarned) {
      this.stallWarned = true;
      log('error', this.syncOnly || this.restored ? 'wallet: sync stalled; saved progress is kept; check the indexer and the deploy log' : 'wallet: sync stalled from the start; check the indexer (Blockfrost) and the deploy log', {
        minutesStill: this.stall.minutesStill(),
      });
    }
  }

  /** Ask whether the saved place is to blame, at most every five minutes; the answer is there at a later check. */
  private askWhy(): void {
    const d = this.blame;
    const now = Date.now();
    if (d.asking || now < d.nextAt) return;
    const parts = this.latest
      ? ([
          ['dustLedgerEvents', this.latest.dust.progress, 'appliedIndex'],
          ['zswapLedgerEvents', this.latest.shielded.progress, 'appliedIndex'],
          ['unshieldedTransactions', this.latest.unshielded.progress, 'appliedId'],
        ] as const).filter(([, p]) => !isStrictlyComplete(p))
      : [];
    d.asking = true;
    d.nextAt = now + BLAME_EVERY_MS;
    void (async () => {
      let yes: boolean | undefined = false;
      for (const [list, p, at] of parts) {
        const one = await this.blames(list, (p as unknown as Record<string, bigint | undefined>)[at] ?? 0n).catch(() => false);
        if (one !== false) yes = one;
        if (one) break;
      }
      // At the provider's limit there is no answer: what was found before still counts.
      if (yes !== undefined) d.answers = yes ? d.answers + 1 : 0;
      d.asking = false;
      log('warn', yes ? 'wallet: stalled, and the indexer has events the saved progress can’t use' : 'wallet: stalled, and the indexer delivers nothing new; saved progress is kept', {
        minutesStill: this.stall.minutesStill(),
        answers: d.answers,
      });
    })();
  }

  async saveProgress(): Promise<void> {
    try {
      this.progress.write({
        shielded: await this.facade.shielded.serializeState(),
        unshielded: await this.facade.unshielded.serializeState(),
        dust: await this.facade.dust.serializeState(),
        ...(this.era ? { era: this.era } : {}),
      });
    } catch (e) {
      log('warn', 'wallet: could not save sync progress', { error: (e as Error).message });
    }
  }

  async stop(): Promise<void> {
    if (this.saveTimer) clearInterval(this.saveTimer);
    if (this.stallTimer) clearInterval(this.stallTimer);
    await Promise.race([this.saveProgress(), new Promise((r) => setTimeout(r, 15_000).unref())]);
    this.sub?.unsubscribe();
    await this.facade.stop();
  }

  get coinPublicKey(): string {
    return this.zswap.coinPublicKey;
  }

  get encryptionPublicKey(): string {
    return this.zswap.encryptionPublicKey;
  }

  isSynced(): boolean {
    return this.latest !== undefined && isFacadeSynced(this.latest);
  }

  async waitSynced(ms: number): Promise<boolean> {
    try {
      await Rx.firstValueFrom(this.facade.state().pipe(Rx.filter(isFacadeSynced), Rx.timeout(ms)));
      return true;
    } catch {
      return false;
    }
  }

  dustBalance(): bigint | undefined {
    return this.latest?.dust.balance(new Date());
  }

  /**
   * A transaction this service checked (policy.ts), handed to the wallet SDK as its bytes: the
   * SDK reads them with its own ledger, at the protocol version it is acting at, and refuses
   * bytes of the other side of the fork. The bytes are exactly the ones the policy read.
   */
  private adopt(tx: SealedTx): FinalizedTx {
    return this.facade.adoptTransaction(tx.serialize(), 'Finalized');
  }

  /** The identifiers of a transaction the wallet SDK handed back, read with the ledger that wrote it. */
  identifiersOf(tx: FinalizedTx): string[] {
    const bytes = new Uint8Array(tx.serialize() as unknown as Uint8Array);
    try {
      return Transaction.deserialize('signature', 'proof', 'binding', bytes).identifiers();
    } catch {
      return Ledger8.Transaction.deserialize('signature', 'proof', 'binding', bytes).identifiers();
    }
  }

  async estimateFee(tx: SealedTx): Promise<bigint> {
    return this.facade.estimateTransactionFee(this.adopt(tx));
  }

  private sign = (payload: Uint8Array) => {
    this.refuseIfSyncOnly();
    return Promise.resolve(this.keystore.signData(payload));
  };

  async payAndSubmit(tx: SealedTx, ttl: Date, approveFee: (fee: bigint) => void): Promise<{ txId: string; fee: bigint }> {
    this.refuseIfSyncOnly();
    let recipe;
    try {
      recipe = await this.facade.balanceFinalizedTransaction(this.adopt(tx), { ttl, tokenKindsToBalance: ['dust'] });
    } catch (e) {
      throw new NotSentError('The sponsor could not add its fee payment (it may be out of DUST). Try later.', true, { cause: e });
    }
    let finalized: FinalizedTx;
    try {
      finalized = await this.facade.finalizeRecipe(await this.facade.signRecipe(recipe, this.sign));
    } catch (e) {
      await this.facade.revert(recipe).catch(() => undefined);
      throw new NotSentError('The sponsor could not finish its fee payment. Try again.', true, { cause: e });
    }
    // The fee this balanced transaction pays (the same figure estimateFee works out, now for
    // the real coins chosen). The caller approves it before anything is sent.
    let fee: bigint;
    try {
      fee = await this.feeOf(finalized);
      approveFee(fee);
    } catch (e) {
      await this.facade.revert(finalized).catch(() => undefined);
      if (e instanceof NotSentError) throw e;
      throw new NotSentError('The sponsor could not work out its fee payment. Try again.', true, { cause: e });
    }
    // Would the network take it? The ledger's own check, at the parameters from when the fee
    // was worked out (preflight.ts). Only a fee shortfall (138), where the check is shown to
    // match the node, stops the call: nothing is sent and no DUST is spent. Any other refusal
    // is logged and the call is sent as before; the node is the judge of those.
    const checked = this.checkBeforeSending(finalized, recipe);
    if (checked.ok === false && checked.code === '138') {
      logSponsored('warn', 'sponsor: the network would refuse this; not sent', checked.facts, fee, {
        error: checked.error,
        nodeError: checked.code,
      });
      await this.facade.revert(finalized).catch(() => undefined);
      throw new NotSentError('The network would refuse the transaction (error 138). Nothing was sent.', false);
    }
    if (checked.ok === false) {
      logSponsored('warn', 'sponsor: the ledger check would refuse this; sent anyway', checked.facts, fee, {
        error: checked.error,
        ...(checked.code ? { nodeError: checked.code } : {}),
      });
    }
    if (checked.ok === 'skipped') logSponsored('info', 'sponsor: not checked before sending', checked.facts, fee, { why: checked.why });
    try {
      return { txId: await this.submit(finalized), fee };
    } catch (e) {
      // The node's full answer, as the anchoring job logs it (error-chain.ts redacts).
      const refused = e instanceof NotSentError;
      logSponsored('warn', refused ? 'sponsor: the network refused this' : 'sponsor: submit failed; it may have been sent', checked.facts, fee, {
        ...(refused ? { nodeError: nodeRefusal(e.cause) ?? 'unknown' } : {}),
        error: describeError(refused ? (e.cause ?? e) : e),
      });
      throw e;
    }
  }

  /** The check before sending, never throwing: a check that breaks is "skipped", not a refusal. */
  private checkBeforeSending(finalized: FinalizedTx, recipe: unknown): Preflight {
    try {
      const params = (recipe as { blockData?: { ledgerParameters?: unknown } } | undefined)?.blockData?.ledgerParameters;
      const bytes = new Uint8Array(finalized.serialize() as unknown as Uint8Array);
      return this.check(bytes, params, this.network, new Date());
    } catch (e) {
      return { ok: 'skipped', facts: { circuits: [], dustSpends: 0, dustPaid: 0n }, why: `check failed: ${describeError(e)}` };
    }
  }

  /** Submit; a node refusal (never admitted) becomes NotSentError and the coins are released. */
  async submit(finalized: FinalizedTx): Promise<string> {
    this.refuseIfSyncOnly();
    try {
      return await this.facade.submitTransaction(finalized);
    } catch (e) {
      const refused = nodeRefusal(e);
      if (refused !== undefined) {
        await this.facade.revert(finalized).catch(() => undefined);
        if (isStaleDustTime(e)) {
          throw new NotSentError('The network’s indexer is behind. Try again in a few minutes.', true, { cause: e });
        }
        throw new NotSentError(`The network refused the transaction (error ${refused}).`, false, { cause: e });
      }
      throw e; // may have been sent
    }
  }

  /** For the anchoring job, which calls anchorBatch itself: balance an unbound call the CLI way. */
  async balanceUnbound(tx: UnboundTx, ttl: Date): Promise<FinalizedTx> {
    this.refuseIfSyncOnly();
    // midnight-js's handle crosses into the wallet SDK as its bytes (each has its own ledger copy).
    const recipe = await this.facade.balanceUnboundTransaction(this.facade.adoptTransaction(tx.serialize(), 'Unbound'), {
      ttl,
    });
    try {
      return await this.facade.finalizeRecipe(await this.facade.signRecipe(recipe, this.sign));
    } catch (e) {
      await this.facade.revert(recipe).catch(() => undefined);
      throw e;
    }
  }

  /** The fee a balanced, finished transaction pays, in SPECKs (the anchoring job's own calls). */
  async feeOf(tx: FinalizedTx): Promise<bigint> {
    return this.facade.calculateTransactionFee(tx);
  }

  async revert(tx: FinalizedTx): Promise<void> {
    await this.facade.revert(tx);
  }
}
