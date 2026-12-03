// Ask mainnet endpoints the questions the sponsor asks at start-up (endpoint-check.ts),
// without a wallet, a seed or a deploy: `npm run check-endpoints -w sponsor`.
//
// For the maintainer's own machine, before any variable is changed on the running sponsor.
// It reads the same settings the sponsor would: BLOCKFROST_PROJECT_ID alone (today's
// endpoints, a way to see the check pass on real mainnet), or INDEXER_URL, INDEXER_WS_URL,
// NODE_WS_URL and MAINNET_ENDPOINT_HOSTS (the endpoints to move to). Put them in the
// environment with `read -s`, never on the command line. It only reads the chain.
// SPDX-License-Identifier: Apache-2.0

import { WebSocket } from "ws";
import { indexerPublicDataProvider } from "@midnight-ntwrk/midnight-js-indexer-public-data-provider";
import { endpointLogSecrets, resolveMainnetEndpoints } from "./config.js";
import { checkMainnetEndpoints, contractReader } from "./endpoint-check.js";
import { MAINNET_CLAIMS_PINS, MAINNET_KEY_CHANGEOVERS, MAINNET_MIN_HEIGHT, MAINNET_VEILCORE_PINS } from "./mainnet-pins.js";
import { scrubOutput } from "./log.js";
import { midnightJsWebSocket, setWsCompression } from "./ws-diagnostics.js";

const main = async (): Promise<number> => {
  scrubOutput(endpointLogSecrets(process.env));
  const problems: string[] = [];
  const { endpoints, fromSettings } = resolveMainnetEndpoints(process.env, problems);
  if (!endpoints) {
    for (const p of problems) console.error(`Not checked: ${p}`);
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
  return checked.ok ? 0 : 1;
};

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(`Not checked: ${e instanceof Error ? e.name : "error"}`);
    process.exit(2);
  },
);
