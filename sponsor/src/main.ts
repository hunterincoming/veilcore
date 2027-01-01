// Starts the sponsor: configuration, safety checks, wallet, the HTTP routes and the
// anchoring job. Every refusal to start says why, in plain words.
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from "node:fs";
import type { Server } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket } from "ws";
import { signatureVerifyingKey } from "@midnightntwrk/ledger-v8";
import { indexerPublicDataProvider } from "@midnight-ntwrk/midnight-js-indexer-public-data-provider";
import {
  assertNotForbidden,
  assertNotMaintenanceKey,
  ConfigError,
  endpointLogSecrets,
  endpointsFromSettings,
  loadConfig,
} from "./config.js";
import { claimsCircuitsPaid, paysForAgreements } from "./policy.js";
import { FacadeWallet } from "./wallet.js";
import { alertReport, SYNC_GRACE_MS } from "./alerts.js";
import { FuelGauge } from "./fuel.js";
import { ProofOfWork } from "./pow.js";
import {
  DailyBudget,
  Limits,
  MINUTE,
  PublicBudget,
  SingleFlight,
  type BudgetState,
} from "./limits.js";
import { Sponsor } from "./sponsor.js";
import { startServer } from "./server.js";
import { createIndexerRelay } from "./indexer-relay.js";
import { JsonFile } from "./state-file.js";
import { ANCHOR_TICK_MINUTES, Anchorer, type Attempt } from "./anchorer.js";
import { Sealer, isSealAttempt, type SealAttempt } from "./sealer.js";
import { HttpRegistry } from "./registry.js";
import { loadVeilcore, MidnightAnchorChain } from "./chain.js";
import { fromSerialized, stateEraOf } from "./contract-state.js";
import { forkLogFields, readFork, type Era, type ForkReading } from "./fork.js";
import { protocolVersionToLedger } from "@midnight-ntwrk/midnight-js-protocol";
import { log, scrubCrashes, scrubOutput, scrubber } from "./log.js";
import { installWsDiagnostics, midnightJsWebSocket, setWsCompression } from "./ws-diagnostics.js";
import { changeoverProblems, checkMainnetEndpoints, contractReader, endpointsStatus, startupEndpointCheck } from "./endpoint-check.js";
import { MAINNET_AUTHORITY_WATCH, MAINNET_CLAIMS_PINS, MAINNET_KEY_CHANGEOVERS, MAINNET_MIN_HEIGHT, MAINNET_VEILCORE_PINS } from "./mainnet-pins.js";
import { AuthorityWatch, indexerAuthorityReader, isSavedAuthorityAlert, type SavedAuthorityAlert } from "./authority-watch.js";
import { chainTick } from "./chain-tick.js";
import { messageOf } from "./error-chain.js";
import { buildInfo } from "./build-info.js";
import { claimStateDir } from "./instance-role.js";
import { startSyncOnly } from "./sync-only.js";

const here = dirname(fileURLToPath(import.meta.url));

/** Where the compiled contract is: the env var, a staged deploy's ./artifacts, or the repo's contract build. */
const findArtifacts = (configured: string): string => {
  if (configured) return resolve(configured);
  const staged = resolve(here, "..", "artifacts", "veilcore");
  if (existsSync(staged)) return staged;
  return resolve(here, "..", "..", "contract", "src", "managed", "veilcore");
};

const isBudget = (v: unknown): v is BudgetState =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as BudgetState).day === "string" &&
  /^\d+$/.test(String((v as BudgetState).spent));
const isAttempt = (v: unknown): v is Attempt =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as Attempt).batchId === "string" &&
  typeof (v as Attempt).txId === "string";

/** Stop cleanly when the platform asks: the wallet saves its progress first. */
const stopOnSignal = (server: Server, wallet: FacadeWallet): void => {
  const stop = async () => {
    log("info", "stopping");
    server.close();
    await wallet.stop().catch(() => undefined);
    process.exit(0);
  };
  process.on("SIGTERM", () => void stop());
  process.on("SIGINT", () => void stop());
};

const main = async (): Promise<void> => {
  if (!("WebSocket" in globalThis))
    (globalThis as { WebSocket?: unknown }).WebSocket = WebSocket;
  // Before anything can print an endpoint URL: they carry the provider's key, in the query or in
  // the host name. The same values as cfg.logSecrets, taken before a refused setting can stop us.
  scrubOutput(endpointLogSecrets(process.env));
  scrubCrashes();
  const cfg = loadConfig(process.env);
  const startedAt = Date.now();
  // VEILCORE_MIDNIGHT_WS_COMPRESSION, when set; otherwise plain to Blockfrost only, as before.
  setWsCompression(cfg.indexerWsCompression);
  // Log why an indexer socket closed (code, reason, which wallet), which the wallet SDK drops:
  // it only prints "[object CloseEvent]". Observes only (ws-diagnostics.ts).
  installWsDiagnostics(log);
  // Which build this is (package versions, commit or deployment): build-info.ts.
  log("info", "sponsor build", buildInfo(process.env));
  const now = () => Date.now();
  // One paying sponsor per wallet: what this STATE_DIR is for (instance-role.ts).
  const claimed = claimStateDir(cfg);
  if (claimed.code)
    log("info", "SPONSOR_SYNC_ONLY: this sponsor only syncs its wallet. It never pays, sends, seals or dates anything", {
      toTakeOverLater: `stop the other sponsor first, then remove SPONSOR_SYNC_ONLY and set SPONSOR_TAKE_OVER=${claimed.code}`,
    });

  // Which side of Midnight's Ledger 9 fork the network is on (fork.ts): the protocol version
  // the indexer reports, and the ledger that wrote the contract's state.
  // midnight-js dials with the `ws` package unless given a class: to Blockfrost, the plain
  // protocol only (ws-diagnostics.ts).
  const publicData = indexerPublicDataProvider(
    cfg.indexer,
    cfg.indexerWS,
    midnightJsWebSocket(cfg.indexerWS, WebSocket, log) as never,
  );
  // MAINNET_KEY_CHANGEOVERS is used only with endpoints from settings, where a bad entry stops
  // start-up (the check below). On Blockfrost it is unused, so it is reported, not fatal.
  if (cfg.network === "mainnet" && !cfg.mainnetEndpointsFromSettings) {
    const issues = changeoverProblems(MAINNET_KEY_CHANGEOVERS, [MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS], Date.now());
    if (issues.length > 0) log("error", "MAINNET_KEY_CHANGEOVERS is not allowed (unused on Blockfrost; it would stop a sponsor on endpoints of its own)", { problems: issues });
  }
  // Mainnet endpoints that came from settings, not Blockfrost: are all three really mainnet,
  // with VeilCore's contracts on it? Asked before the wallet is built; any wrong answer stops
  // here. On Blockfrost nothing is asked (endpoint-check.ts startupEndpointCheck).
  await startupEndpointCheck(
    cfg,
    (endpoints) =>
      checkMainnetEndpoints({
        ...endpoints,
        pins: [MAINNET_VEILCORE_PINS, ...(cfg.claimsAddress ? [MAINNET_CLAIMS_PINS] : [])],
        changeovers: MAINNET_KEY_CHANGEOVERS,
        knownPins: [MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS],
        minHeight: MAINNET_MIN_HEIGHT,
        readContract: contractReader(publicData),
      }),
    log,
  );
  const readChain = async (): Promise<{ protocolVersion: number; stateEra: Era | undefined; read: Awaited<ReturnType<typeof publicData.queryContractState>> }> => {
    const protocolVersion = await publicData.queryLatestProtocolVersion();
    const read = await publicData.queryContractState(cfg.contractAddress);
    let stateEra: Era | undefined;
    try {
      stateEra = read ? stateEraOf(read.contractState.serialize()) : undefined;
    } catch {
      stateEra = undefined;
    }
    return { protocolVersion, stateEra, read };
  };
  // Has a maintenance key been used (authority-watch.ts)? Checked on the same reads as the fork
  // check, start-up's and every ten minutes after, on Blockfrost too. Mainnet only: the pins are
  // mainnet's. Once raised, kept in STATE_DIR until a build with the chain's values as pins.
  const authorityFile = new JsonFile<SavedAuthorityAlert>(join(cfg.stateDir, "authority-alert.json"), isSavedAuthorityAlert);
  const authority = new AuthorityWatch(
    cfg.network === "mainnet" ? MAINNET_AUTHORITY_WATCH : [],
    { load: () => authorityFile.load(), save: (a) => authorityFile.save(a), clear: () => authorityFile.clear() },
    log,
    () => Date.now(),
  );
  const authorityReader = (mainRead: Awaited<ReturnType<typeof publicData.queryContractState>>) =>
    indexerAuthorityReader(publicData, cfg.contractAddress, mainRead);
  const first = await readChain();
  log("info", "authority check", { contracts: authority.size });
  void authority.check(authorityReader(first.read)).catch((e: unknown) =>
    log("warn", "authority check failed", { error: e instanceof Error ? e.message : String(e) }),
  );
  let chainEra: Era | undefined = first.stateEra;
  if (chainEra === undefined) {
    try {
      chainEra = protocolVersionToLedger(first.protocolVersion);
    } catch {
      chainEra = undefined;
    }
  }

  const wallet = await FacadeWallet.build(cfg.seed, {
    network: cfg.network,
    indexer: cfg.indexer,
    indexerWS: cfg.indexerWS,
    nodeWS: cfg.nodeWS,
    proofServer: cfg.proofServer,
    stateDir: cfg.stateDir,
    chainEra,
    ...(cfg.syncOnly ? { syncOnly: true } : {}),
    ...(cfg.carryProgress ? { carryProgress: true } : {}),
  });
  let fork: ForkReading = readFork(first.protocolVersion, wallet.forksV9, first.stateEra);
  log(fork.agree ? "info" : "error", "fork check", forkLogFields(fork));
  if (fork.agree) wallet.setChainEra(fork.walletEra);
  assertNotForbidden(
    [wallet.addresses.unshielded, wallet.addresses.dust],
    cfg.forbiddenAddresses,
  );
  log("info", "sponsor wallet", {
    network: cfg.network,
    unshielded: wallet.addresses.unshielded,
    dust: wallet.addresses.dust,
  });

  // The contract must exist here, and the seed must not be its maintenance key.
  const read = first.read;
  // Either ledger's state (before or after the network's fork): contract-state.ts.
  const contract = read ? fromSerialized(read.contractState) : null;
  if (!contract)
    throw new ConfigError([
      `There is no contract at ${cfg.contractAddress} on ${cfg.network}.`,
    ]);
  assertNotMaintenanceKey(
    cfg.seed,
    contract.maintenanceAuthority.committee,
    signatureVerifyingKey,
  );

  await wallet.start();
  log("info", "wallet started; syncing (the first sync can take a long time)");

  // SPONSOR_SYNC_ONLY ends here: nothing below this line (paying, the budget, sealing, dating,
  // the relay) is ever made (sync-only.ts).
  if (cfg.syncOnly) {
    const server = startSyncOnly(cfg, wallet, scrubber(cfg.logSecrets));
    log("info", "listening", { port: cfg.port, syncOnly: true });
    setInterval(() => log("info", "sync progress", { synced: wallet.isSynced(), ...wallet.syncProgress() }), 10 * MINUTE).unref();
    stopOnSignal(server, wallet);
    return;
  }

  const pow = process.env.POW_SECRET?.trim()
    ? new ProofOfWork(
        Buffer.from(process.env.POW_SECRET.trim()),
        cfg.powDifficulty,
        10 * MINUTE,
        now,
        cfg.powMaxDifficulty,
      )
    : ProofOfWork.withRandomSecret(cfg.powDifficulty, 10 * MINUTE, now, cfg.powMaxDifficulty);
  const limits = new Limits(cfg.limits, now);
  const budgetFile = new JsonFile<BudgetState>(
    join(cfg.stateDir, "budget.json"),
    isBudget,
  );
  const budget = new DailyBudget(
    cfg.dailyBudgetSpecks,
    now,
    budgetFile.load(),
    (s) => budgetFile.save(s),
  );
  const queue = new SingleFlight(cfg.queueDepth);
  const sponsor = new Sponsor(
    {
      policy: {
        contractAddress: cfg.contractAddress,
        allowedCircuits: cfg.allowedCircuits,
        ...(cfg.claimsAddress ? { claimsAddress: cfg.claimsAddress } : {}),
        maxBytes: cfg.maxTxBytes,
        maxTtlMs: cfg.maxTtlMs,
      },
      maxFeeSpecks: { default: cfg.maxFeeSpecks },
      sponsorTtlMs: cfg.maxTtlMs,
      rememberMs: 2 * 60 * MINUTE,
      syncWaitMs: 30_000,
    },
    wallet,
    pow,
    limits,
    // Everything but the share kept for anchoring and sealing (limits.ts PublicBudget).
    new PublicBudget(budget, cfg.anchorReserveSpecks),
    queue,
    now,
  );

  const fuel = new FuelGauge(now);
  let anchorer: Anchorer | undefined;
  let sealer: Sealer | undefined;
  let anchorerNote = cfg.anchorer.enabled ? "" : `off: ${cfg.anchorer.why}`;
  // Runs a job while holding the wallet (one fee payment at a time).
  const exclusive = <T>(job: () => Promise<T>) =>
    queue.run(
      async () => {
        if (!wallet.isSynced() && !(await wallet.waitSynced(60_000)))
          throw new Error("wallet not synced");
        return job();
      },
      { bypassLimit: true },
    );
  // The contract on chain, for both background jobs. Sealing revocations does not need the
  // anchoring job: it runs whenever this build's sealRevocations key matches the chain's.
  let chain: MidnightAnchorChain | undefined;
  let check:
    | Awaited<ReturnType<MidnightAnchorChain["contractCheck"]>>
    | undefined;
  try {
    const artifacts = findArtifacts(cfg.artifactsDir);
    const veilcore = await loadVeilcore(artifacts);
    chain = new MidnightAnchorChain(
      veilcore,
      artifacts,
      cfg.contractAddress,
      cfg.indexer,
      cfg.indexerWS,
      cfg.proofServer,
      wallet,
      wallet.coinPublicKey,
      wallet.encryptionPublicKey,
      cfg.network,
    );
    check = await chain.contractCheck();
  } catch (e) {
    if (cfg.anchorer.enabled)
      anchorerNote = `off: ${e instanceof Error ? e.message : String(e)}`;
    log(
      "warn",
      `sealing job off: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
  if (cfg.anchorer.enabled && chain && check) {
    if (!check.anchorBatchKeyMatches) {
      anchorerNote =
        "off: the anchorBatch key in VEILCORE_ARTIFACTS_DIR is not the one on chain (wrong build)";
    } else {
      const attempts = new JsonFile<Attempt>(
        join(cfg.stateDir, "anchor-attempt.json"),
        isAttempt,
      );
      anchorer = new Anchorer(
        {
          network: cfg.network,
          contractAddress: cfg.contractAddress,
          sealEveryMs: cfg.anchorer.everyMs,
          sealAtPending: cfg.anchorer.sealAtPending,
          landingGraceMs: 10 * MINUTE,
          waitForLandingMs: 5 * MINUTE,
          pollMs: 10_000,
          maxFeeSpecks: cfg.maxFeeSpecks,
        },
        new HttpRegistry(cfg.anchorer.registryUrl, cfg.anchorer.operatorToken),
        chain,
        {
          load: () => attempts.load(),
          save: (a) => attempts.save(a),
          clear: () => attempts.clear(),
        },
        exclusive,
        budget, // the same daily budget the public endpoint pays from
        now,
        (ms) => new Promise((r) => setTimeout(r, ms)),
        log,
      );
    }
  }
  if (chain && check?.sealKeyMatches) {
    const seals = new JsonFile<SealAttempt>(
      join(cfg.stateDir, "seal-attempt.json"),
      isSealAttempt,
    );
    sealer = new Sealer(
      chain,
      {
        load: () => seals.load(),
        save: (a) => seals.save(a),
        clear: () => seals.clear(),
      },
      exclusive,
      budget,
      cfg.maxFeeSpecks,
      now,
      log,
    );
  } else if (chain)
    log(
      "warn",
      "sealing job off: no sealRevocations key matching the chain in VEILCORE_ARTIFACTS_DIR",
    );
  if (anchorerNote) log("warn", `anchoring job ${anchorerNote}`);

  const server = startServer(
    {
      sponsor,
      pow,
      limits,
      // Public: no error text (anchorerNote can hold one) and no batch or transaction in flight.
      extraStatus: (detail) => ({
        network: cfg.network,
        contractAddress: cfg.contractAddress,
        // Only when the mainnet endpoints came from settings and passed the start-up check
        // (endpoint-check.ts); absent on Blockfrost, so that answer is unchanged.
        ...endpointsStatus(cfg),
        // While it catches up on endpoints from settings: how far it is, for whoever is waiting.
        ...(cfg.mainnetEndpointsFromSettings && !wallet.isSynced() && wallet.syncProgress()
          ? { syncProgress: wallet.syncProgress() }
          : {}),
        // Whether this sponsor pays for license and other agreement calls (policy.ts): what
        // deploy:mainnet checks before it puts a site with licenses switched on live.
        agreements: paysForAgreements(cfg.allowedCircuits),
        // Whether this sponsor pays for claims (policy.ts CLAIMS_CIRCUITS), and on which contract.
        claims: cfg.claimsAddress !== undefined,
        // Which claims circuits it pays for (policy.ts claimsCircuitsPaid): how a site deploy
        // tells this sponsor from one running older code (scripts/two-record-claims.mjs).
        claimsCircuits: claimsCircuitsPaid(cfg.claimsAddress),
        ...(cfg.claimsAddress ? { claimsAddress: cfg.claimsAddress } : {}),
        // True while the wallet sync has applied nothing for 30 minutes (wallet.ts checkStall).
        syncStalled: wallet.syncStalled(),
        // Operator only: days of DUST left at the rate it has been falling (fuel.ts); null when
        // it isn't falling or there aren't six hours of readings yet.
        ...(detail ? { fuelRunwayDays: fuel.runwayDays() ?? null } : {}),
        // Which side of Midnight's Ledger 9 fork, and whether wallet, midnight-js and chain agree (fork.ts).
        fork: { protocolVersion: fork.protocolVersion, ledger: fork.walletEra, agree: fork.agree },
        sealer: sealer
          ? { enabled: true, ...sealer.publicStatus() }
          : { enabled: false },
        anchorer: anchorer
          ? detail
            ? { enabled: true, ...anchorer.status() }
            : anchorer.publicStatus()
          : detail
            ? { enabled: false, note: anchorerNote }
            : { enabled: false },
      }),
      // For an outside monitor (alerts.ts): stamping failing, sync stuck, or fuel low (with
      // the days left at the rate it has been going, fuel.ts).
      alerts: () =>
        alertReport({
          authorityChanged: authority.raised(),
          forkMismatch: !fork.agree,
          anchoringFailing: anchorer
            ? anchorer.publicStatus().alert
            : undefined,
          syncStalled: wallet.syncStalled(),
          synced: wallet.isSynced(),
          startedAt,
          now: Date.now(),
          syncGraceMs: SYNC_GRACE_MS,
          dustSpecks: wallet.isSynced() ? wallet.dustBalance() : undefined,
          dustLowSpecks: cfg.alertDustLowSpecks,
          fuelRunwayDays: fuel.runwayDays(),
          fuelLowRunwayDays: cfg.alertFuelRunwayDays,
        }),
      statusToken: cfg.statusToken || undefined,
      // The same values the process output is scrubbed of, out of every answer too.
      scrub: scrubber(cfg.logSecrets),
      allowedOrigins: cfg.allowedOrigins,
      trustProxyHops: cfg.trustProxyHops,
      maxBodyBytes: Math.ceil((cfg.maxTxBytes * 4) / 3) + 4096,
      // A hosted test site reads the chain through here, so its page carries no key.
      indexerRelay: createIndexerRelay({
        indexer: cfg.indexer,
        indexerWS: cfg.indexerWS,
        allowedOrigins: cfg.allowedOrigins,
        // A provider of its own: its "try again later" is passed on (indexer-relay.ts).
        retryLater: endpointsFromSettings(process.env),
        ...(cfg.relayUpstream ? { upstream: cfg.relayUpstream } : {}),
      }),
    },
    cfg.port,
  );
  log("info", "listening", { port: cfg.port });

  setInterval(() => limits.sweep(), MINUTE).unref();
  // The DUST balance every ten minutes, for the runway in /sponsor/alerts (fuel.ts). Reads
  // only what the wallet already reports.
  const noteFuel = () => {
    try {
      fuel.note(wallet.isSynced() ? wallet.dustBalance() : undefined);
    } catch {
      // a reading missed; the next one is ten minutes away
    }
  };
  setInterval(noteFuel, 10 * MINUTE).unref();
  setTimeout(noteFuel, MINUTE).unref();
  // The fork check again every ten minutes: a network can fork while this runs (preprod). Then
  // the authority check on the same read (chain-tick.ts: it can't change the fork check).
  setInterval(
    () =>
      void chainTick(readChain, {
        fork: (c) => {
          const was = fork;
          fork = readFork(c.protocolVersion, wallet.forksV9, c.stateEra);
          if (!fork.agree || !was.agree) log(fork.agree ? "info" : "error", "fork check", forkLogFields(fork));
          if (!fork.agree) return;
          if (was.agree && was.walletEra === "v8" && fork.walletEra === "v9") {
            log("warn", "fork check: the network moved to Ledger 9", forkLogFields(fork));
            wallet.crossedFork();
            return;
          }
          wallet.setChainEra(fork.walletEra);
        },
        authority: (c) => authority.check(authorityReader(c.read)),
        onReadError: (e: unknown) =>
          log("warn", "fork check: could not read the chain", {
            error: e instanceof Error ? e.message : String(e),
          }),
        onAuthorityError: (e: unknown) =>
          log("warn", "authority check failed", { error: e instanceof Error ? e.message : String(e) }),
      }),
    10 * MINUTE,
  ).unref();
  setInterval(
    () =>
      log("info", "counters", { ...sponsor.counters, queue: queue.waiting }),
    60 * MINUTE,
  ).unref();

  let running = false;
  const tick = async () => {
    if ((!anchorer && !sealer) || running || !wallet.isSynced()) return;
    running = true;
    try {
      if (anchorer) {
        const outcome = await anchorer
          .runOnce()
          .catch(
            (e: unknown) =>
              `failed: ${messageOf(e)}`,
          );
        log("info", `anchoring: ${outcome}`);
      }
      if (sealer)
        await sealer
          .runOnce()
          .catch((e: unknown) =>
            log(
              "warn",
              `sealing: ${messageOf(e)}`,
            ),
          );
    } finally {
      running = false;
    }
  };
  setInterval(() => void tick(), ANCHOR_TICK_MINUTES * MINUTE).unref();
  setTimeout(() => void tick(), MINUTE).unref();

  stopOnSignal(server, wallet);
};

main().catch((e: unknown) => {
  log(
    "error",
    e instanceof ConfigError
      ? e.message
      : `the sponsor stopped: ${e instanceof Error ? e.message : String(e)}`,
  );
  process.exit(1);
});
