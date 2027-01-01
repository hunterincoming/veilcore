// Starts the indexer relay on its own, read-only: what veilcore.org's check page reads
// Midnight through (indexer-relay.ts, docs/check-on-chain.md). No wallet, no fees, no
// anchoring. Start with `node dist/relay-main.js`.
// GET /alerts tells an outside monitor whether Blockfrost is answering with recent blocks.
// SPDX-License-Identifier: Apache-2.0

import { createServer } from "node:http";
import { clientIp } from "./server.js";
import { createIndexerRelay, loadReadRelayConfig, readRelayHandler } from "./indexer-relay.js";
import { createCardanoRelay } from "./cardano-relay.js";
import { createUpstreamCheck } from "./upstream-check.js";
import { endpointLogSecrets } from "./config.js";
import { log, scrubCrashes, scrubOutput } from "./log.js";

// Before anything can print an address: it carries the provider's key, in the query or the host.
scrubOutput(endpointLogSecrets(process.env));
scrubCrashes();
const loaded = loadReadRelayConfig(process.env);
if (!loaded.ok) {
  for (const p of loaded.problems) console.error(`The relay did not start: ${p}`);
  process.exit(1);
}
const cfg = loaded.config;
scrubOutput(cfg.secrets);

const relay = createIndexerRelay({
  indexer: cfg.indexer,
  indexerWS: cfg.indexerWS,
  allowedOrigins: cfg.allowedOrigins,
  ...(cfg.retryLater ? { retryLater: true } : {}),
  ...(cfg.upstream ? { upstream: cfg.upstream } : {}),
});
// GET /cardano/tx/<hash>, only when a Cardano project id is set (cardano-relay.ts).
const cardano = cfg.cardano ? createCardanoRelay(cfg.cardano) : undefined;
const ip = (req: Parameters<typeof clientIp>[0]) => clientIp(req, cfg.trustProxyHops);
// GET /alerts: Blockfrost answers with a block under 10 minutes old (upstream-check.ts).
const upstream = createUpstreamCheck({
  indexer: cfg.indexer,
  fetch: (...a) => {
    relay.countOwn();
    return fetch(...a);
  },
});
const server = createServer((req, res) => void readRelayHandler(relay, cfg, ip, cardano, upstream)(req, res));
relay.attach(server, ip);
server.requestTimeout = 60_000;
server.listen(cfg.port, () =>
  log("info", "read-only indexer relay listening", {
    port: cfg.port,
    network: cfg.network,
    origins: cfg.allowedOrigins,
    cardano: cfg.cardano?.network ?? "off",
  }),
);

const stop = () => {
  log("info", "stopping");
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5_000).unref();
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
