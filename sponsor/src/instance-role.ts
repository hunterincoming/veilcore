// One paying sponsor per wallet.
//
// Two full sponsors on one wallet spend the same DUST coins, each with its own daily budget, and
// both date the same batches. That only happens by accident when a second one is set up to take
// over from the first (SPONSOR_SYNC_ONLY, sync-only.ts) and starts paying while the first still
// does. So a STATE_DIR remembers what it was made for, in `instance.json`:
//   - a folder a sync-only sponsor filled is refused by a full one until SPONSOR_TAKE_OVER holds
//     the code written there. The code is made for that one folder, so the setting copied to
//     another service opens nothing;
//   - on mainnet an EMPTY folder is refused the same way: that is what a second service looks
//     like (a copy of the running one, made with Railway's Duplicate, or one whose
//     SPONSOR_SYNC_ONLY was forgotten), and also what a service looks like whose volume is gone;
//   - a sync-only sponsor refuses a folder a full one has used.
// A folder in use (the running sponsor's) is left alone: a full sponsor starts on it as it always
// has, and nothing is written.
//
// What it can't do: see a sponsor running somewhere else. It makes the operator say, once, that
// the other one is stopped.
// SPDX-License-Identifier: Apache-2.0

import { randomBytes } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ConfigError, type Config } from './config.js';
import { JsonFile } from './state-file.js';
import { indexerId } from './wallet.js';

export const INSTANCE_FILE = 'instance.json';

/** `sync-only` and `waiting`: not to pay until taken over with `code`. `full`: taken over. */
export type InstanceRole = { readonly role: 'sync-only' | 'waiting' | 'full'; readonly code: string; readonly indexer?: string };

const isRole = (v: unknown): v is InstanceRole =>
  typeof v === 'object' &&
  v !== null &&
  ['sync-only', 'waiting', 'full'].includes((v as InstanceRole).role) &&
  /^[0-9a-f]{12}$/.test(String((v as InstanceRole).code));

/** What a sponsor keeps in STATE_DIR: any of these means one has run on this folder. */
const USED = /^(wallet-.*\.bin(\..*)?|budget\.json|anchor-attempt\.json|seal-attempt\.json|authority-alert\.json)$/;
const usedFolder = (dir: string): boolean => {
  try {
    return readdirSync(dir).some((f) => USED.test(f));
  } catch {
    return false; // not made yet
  }
};

/**
 * On Railway a folder outside the service's volume is empty at every deploy, and a code written
 * there is gone at the next one. Railway names the volume's folder in RAILWAY_VOLUME_MOUNT_PATH.
 */
const volumeProblem = (stateDir: string, env: Record<string, string | undefined>): string => {
  if (!env.RAILWAY_SERVICE_ID) return '';
  const mount = env.RAILWAY_VOLUME_MOUNT_PATH?.trim();
  const inside = mount && (resolve(stateDir) === resolve(mount) || resolve(stateDir).startsWith(`${resolve(mount)}/`));
  return inside
    ? ''
    : ` This service has no volume at STATE_DIR (${mount ? `its volume is mounted at ${mount}` : 'none is attached'}): if it has run before, attach its volume again and change nothing else.`;
};

const takeOverSteps = (code: string): string =>
  `If this is meant to be the one paying sponsor: stop any other sponsor on this wallet first, then set SPONSOR_TAKE_OVER=${code} here (the code is for this STATE_DIR only). If it is meant to sync beside a running one, set SPONSOR_SYNC_ONLY=1 instead.`;

/**
 * Checks, and records, what this STATE_DIR is for. Throws ConfigError when starting could mean
 * two paying sponsors. Returns the take-over code of a sync-only folder, for the log.
 */
export const claimStateDir = (
  cfg: Pick<Config, 'stateDir' | 'syncOnly' | 'takeOver' | 'network' | 'indexer'>,
  newCode: () => string = () => randomBytes(6).toString('hex'),
  env: Record<string, string | undefined> = process.env,
): { code?: string } => {
  const file = new JsonFile<InstanceRole>(join(cfg.stateDir, INSTANCE_FILE), isRole);
  const was = file.load();
  const indexer = indexerId(cfg.indexer);
  if (cfg.syncOnly) {
    if (was?.role === 'full' || (was === undefined && usedFolder(cfg.stateDir)))
      throw new ConfigError([
        'SPONSOR_SYNC_ONLY=1 is set, but this STATE_DIR belongs to a full sponsor. A sync-only sponsor needs a STATE_DIR (a volume) of its own. If this is the running sponsor, remove SPONSOR_SYNC_ONLY.',
      ]);
    const code = was?.code ?? newCode();
    if (was?.role !== 'sync-only' || was.indexer !== indexer) file.save({ role: 'sync-only', code, indexer });
    return { code };
  }
  if (was?.role === 'full') return {};
  if (was === undefined) {
    if (cfg.network !== 'mainnet' || usedFolder(cfg.stateDir)) return {};
    const code = newCode();
    file.save({ role: 'waiting', code });
    throw new ConfigError([
      `This STATE_DIR is empty, so this could be a second sponsor on a wallet that already has one (never use Railway's Duplicate on a sponsor).${volumeProblem(cfg.stateDir, env)} ${takeOverSteps(code)}`,
    ]);
  }
  if (was.role === 'sync-only' && was.indexer !== undefined && was.indexer !== indexer)
    throw new ConfigError([
      'The sync-only sponsor that filled this STATE_DIR read another indexer than INDEXER_URL (or Blockfrost) names here, so its progress would not be used. Give this sponsor the same indexer first.',
    ]);
  if (cfg.takeOver !== was.code)
    throw new ConfigError([
      `${was.role === 'sync-only' ? 'A sync-only sponsor filled this STATE_DIR' : 'This STATE_DIR has not been used by a paying sponsor yet'}.${volumeProblem(cfg.stateDir, env)} ${takeOverSteps(was.code)}`,
    ]);
  file.save({ role: 'full', code: was.code });
  return {};
};
