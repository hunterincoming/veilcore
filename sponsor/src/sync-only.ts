// SPONSOR_SYNC_ONLY=1: a sponsor that only follows the chain, so a second one can catch up on
// another provider while the live one keeps working. Off by default.
//
// What it does: syncs the wallet, saves progress to its own STATE_DIR, and says how far it is.
// What it cannot do: pay, prove, sign, send, seal, date a batch, or touch NIGHT or a DUST
// registration. Not because it is asked not to:
//   - its wallet is built with a sender and a prover that refuse everything (wallet.ts
//     refusingServices), and the wallet's own paying calls refuse before that;
//   - main.ts hands over to this file before the sponsor, the anchoring job, the sealing job and
//     the budget are made: none of them exists in this mode;
//   - the settings refuse the registry's token beside SPONSOR_SYNC_ONLY (config.ts).
// SPDX-License-Identifier: Apache-2.0

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Config } from './config.js';
import { endpointsStatus } from './endpoint-check.js';
import type { FacadeWallet } from './wallet.js';

export type SyncingWallet = Pick<FacadeWallet, 'syncOnly' | 'isSynced' | 'syncStalled' | 'syncProgress'>;

/** What GET /sponsor/status says in this mode. No `agreements` and no anchoring: a site deploy refuses it. */
export const syncOnlyStatus = (
  cfg: Pick<Config, 'network' | 'contractAddress' | 'mainnetEndpointsFromSettings'>,
  wallet: SyncingWallet,
): Record<string, unknown> => {
  const progress = wallet.syncProgress();
  return {
    syncOnly: true,
    synced: wallet.isSynced(),
    accepting: false,
    network: cfg.network,
    contractAddress: cfg.contractAddress,
    ...endpointsStatus(cfg),
    syncStalled: wallet.syncStalled(),
    ...(progress ? { syncProgress: progress } : {}),
    sealer: { enabled: false },
    anchorer: { enabled: false },
  };
};

export const syncOnlyHandler =
  (cfg: Parameters<typeof syncOnlyStatus>[0], wallet: SyncingWallet, scrub: (text: string) => string) =>
  (req: IncomingMessage, res: ServerResponse): void => {
    const send = (status: number, body: unknown): void => {
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      });
      res.end(scrub(JSON.stringify(body)));
    };
    const path = (req.url ?? '/').split('?')[0];
    if (req.method === 'GET' && path === '/health') return send(200, { ok: true });
    if (req.method === 'GET' && path === '/sponsor/status') return send(200, syncOnlyStatus(cfg, wallet));
    if (req.method === 'GET' && path === '/sponsor/alerts') {
      // Not "not-synced": a first sync on a small allowance takes days, and nothing waits on it.
      const problems = wallet.syncStalled() ? ['sync-stalled'] : [];
      return send(problems.length ? 503 : 200, { ok: problems.length === 0, problems });
    }
    if (path === '/sponsor' || path === '/sponsor/challenge')
      return send(503, { ok: false, code: 'sync-only', reason: 'This sponsor only syncs its wallet. It pays for nothing.' });
    send(404, { ok: false, reason: 'Not found.' });
  };

/** The whole service in this mode, once the wallet has started. */
export const startSyncOnly = (cfg: Config, wallet: SyncingWallet, scrub: (text: string) => string): Server => {
  if (!wallet.syncOnly) throw new Error('A sync-only sponsor needs a wallet built to sync only.');
  const server = createServer(syncOnlyHandler(cfg, wallet, scrub));
  server.requestTimeout = 60_000;
  server.listen(cfg.port);
  return server;
};
