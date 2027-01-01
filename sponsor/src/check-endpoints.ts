// Ask mainnet endpoints the questions the sponsor asks at start-up (endpoint-check.ts),
// without a wallet, a seed or a deploy: `npm run check-endpoints -w sponsor`.
//
// For the maintainer's own machine, before any variable is changed on the running sponsor.
// It reads the same settings the sponsor would: BLOCKFROST_PROJECT_ID alone (today's
// endpoints, a way to see the check pass on real mainnet), or INDEXER_URL, INDEXER_WS_URL,
// NODE_WS_URL and MAINNET_ENDPOINT_HOSTS (the endpoints to move to). Put them in the
// environment with `read -s`, never on the command line. It only reads the chain.
//
// With `-- --saved-progress` it then answers one more question: could a wallet synced on the
// indexer used until now carry on from its saved place on these ones, or would it read the chain
// again from the start (compare-indexers.ts)? The one used until now is Blockfrost's, from
// BLOCKFROST_PROJECT_ID, or the one in OLD_INDEXER_URL and OLD_INDEXER_WS_URL.
// SPDX-License-Identifier: Apache-2.0

import { WebSocket } from "ws";
import { indexerPublicDataProvider } from "@midnight-ntwrk/midnight-js-indexer-public-data-provider";
import { comparisonProblem, compareSavedProgress, type IndexerPair } from "./compare-indexers.js";
import { endpointLogSecrets, endpointSecrets, resolveMainnetEndpoints } from "./config.js";
import { checkMainnetEndpoints, contractReader } from "./endpoint-check.js";
import { MAINNET_CLAIMS_PINS, MAINNET_KEY_CHANGEOVERS, MAINNET_MIN_HEIGHT, MAINNET_VEILCORE_PINS } from "./mainnet-pins.js";
import { scrubCrashes, scrubOutput } from "./log.js";
import { midnightJsWebSocket, setWsCompression } from "./ws-diagnostics.js";

const main = async (): Promise<number> => {
  scrubOutput([
    ...endpointLogSecrets(process.env),
    ...endpointSecrets([process.env.OLD_INDEXER_URL?.trim() ?? "", process.env.OLD_INDEXER_WS_URL?.trim() ?? ""]),
  ]);
  scrubCrashes();
  const args = process.argv.slice(2);
  // Never the argument itself: it could be an address with a key, pasted in the wrong place.
  if (args.some((a) => a !== "--saved-progress")) {
    console.error("Not checked: the only option is --saved-progress. Addresses go in the environment with `read -s`, never on the command line.");
    return 2;
  }
  const problems: string[] = [];
  const { endpoints, fromSettings } = resolveMainnetEndpoints(process.env, problems);
  if (!endpoints) {
    for (const p of problems) console.error(`Not checked: ${p}`);
    return 2;
  }
  let old: IndexerPair | undefined;
  if (args.length > 0) {
    old = oldIndexer(process.env);
    if (!fromSettings || !old) {
      console.error(
        "Not checked: --saved-progress compares two indexers. The new one: INDEXER_URL, INDEXER_WS_URL, NODE_WS_URL and MAINNET_ENDPOINT_HOSTS. The one used until now: BLOCKFROST_PROJECT_ID, or OLD_INDEXER_URL (https://) and OLD_INDEXER_WS_URL (wss://).",
      );
      return 2;
    }
  }
  const same = old && endpoints ? comparisonProblem(old, endpoints) : undefined;
  if (same) {
    console.error(`Not checked: ${same}`);
    return 2;
  }
  const compression = (process.env.VEILCORE_MIDNIGHT_WS_COMPRESSION ?? "").trim().toLowerCase();
  if (compression === "on" || compression === "off") setWsCompression(compression);
  const publicData = indexerPublicDataProvider(
    endpoints.indexer,
    endpoints.indexerWS,
    midnightJsWebSocket(endpoints.indexerWS, WebSocket, () => undefined) as never,
  );
  console.log(
    `Checking mainnet endpoints from ${fromSettings ? "INDEXER_URL, INDEXER_WS_URL and NODE_WS_URL" : "BLOCKFROST_PROJECT_ID"} …`,
  );
  const checked = await checkMainnetEndpoints({
    indexer: endpoints.indexer,
    indexerWS: endpoints.indexerWS,
    nodeWS: endpoints.nodeWS,
    pins: [MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS],
    changeovers: MAINNET_KEY_CHANGEOVERS,
        knownPins: [MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS],
    minHeight: MAINNET_MIN_HEIGHT,
    readContract: contractReader(publicData),
  });
  for (const [k, v] of Object.entries(checked.facts)) console.log(`  ${k}: ${JSON.stringify(v)}`);
  for (const p of checked.problems) console.log(`  FAIL  ${p}`);
  console.log(
    checked.ok
      ? "RESULT: PASS. These endpoints are mainnet, with VeilCore's contracts and keys as recorded, and node and indexer agree."
      : "RESULT: FAIL. A mainnet sponsor given these endpoints would refuse to start.",
  );
  if (!checked.ok || !old) return checked.ok ? 0 : 1;

  console.log("\nCould the wallet carry on from its saved place? The same places in both indexers, compared:");
  const { verdict } = await compareSavedProgress(old, endpoints, { say: (line) => console.log(line) });
  console.log(SAVED_PROGRESS_RESULT[verdict]);
  return verdict === "pass" ? 0 : verdict === "fail" ? 1 : 2;
};

const SAVED_PROGRESS_RESULT = {
  pass:
    "SAVED PROGRESS: PASS. Both indexers number the same events and transactions the same way at every place checked, up to the newest, so a sponsor moved to the new one should carry on from its saved place. (Not a guarantee: places are samples, and a provider may run several indexers behind one address that number differently. The newest stretch was read five times to make that unlikely. If it goes wrong, the wallet refuses the events, and the sponsor sets the new progress aside and syncs from the start; the old provider's progress is kept.)",
  fail:
    "SAVED PROGRESS: FAIL. The two indexers number things differently, so the saved place means nothing on the new one. A sponsor there has to sync from the start, which it does by itself (docs/ops/own-midnight-endpoints.md, part 7).",
  "not-checked":
    'SAVED PROGRESS: NOT CHECKED. Something could not be compared (the lines with "??"). This is not a pass: try again, or plan for a sync from the start.',
} as const;

/** The indexer used until now: OLD_INDEXER_*, or Blockfrost's mainnet one. */
const oldIndexer = (env: Record<string, string | undefined>): IndexerPair | undefined => {
  const indexer = env.OLD_INDEXER_URL?.trim() ?? "";
  const indexerWS = env.OLD_INDEXER_WS_URL?.trim() ?? "";
  if (indexer || indexerWS)
    return /^https:\/\//.test(indexer) && /^wss:\/\//.test(indexerWS) ? { indexer, indexerWS } : undefined;
  return resolveMainnetEndpoints({ BLOCKFROST_PROJECT_ID: env.BLOCKFROST_PROJECT_ID }, []).endpoints;
};

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(`Not checked: ${e instanceof Error ? e.name : "error"}`);
    process.exit(2);
  },
);
