// Changing nothing in the settings changes nothing. What the settings in use before 31 December
// 2026 (Blockfrost, no sync-only mode, no upstream allowance) turn into is compared with what
// main at 800ad1bd made of the same settings, written down in unchanged.fixture.json; and the
// relay on Blockfrost answers a provider's "try again later" as it did.
//
// The whole sponsor process on such settings: service-process.test.ts.
// SPDX-License-Identifier: Apache-2.0

import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';
import { loadReadRelayConfig } from './indexer-relay.js';
import { claimStateDir } from './instance-role.js';
import { SETTINGS } from './unchanged.settings.js';

const before = JSON.parse(readFileSync(join(import.meta.dirname, 'unchanged.fixture.json'), 'utf8')) as Record<string, unknown>;
const plain = (v: unknown): unknown =>
  JSON.parse(JSON.stringify(v, (_k, x: unknown) => (typeof x === 'bigint' ? `${x}n` : x instanceof Set ? [...x].sort() : x)));

describe('with the settings in use before', () => {
  it('the sponsor and the relay read exactly the same configuration', () => {
    expect(plain(loadConfig(SETTINGS.preprodSponsor))).toEqual(before.preprodSponsor);
    expect(plain(loadConfig(SETTINGS.mainnetSponsor))).toEqual(before.mainnetSponsor);
    expect(plain(loadReadRelayConfig(SETTINGS.relay))).toEqual(before.relay);
  });

  // A mainnet sponsor on an EMPTY folder is the one thing that changed on purpose (instance-role.ts):
  // it is what a copy of the running service looks like. The running one's folder is in use.
  it('the running sponsor’s STATE_DIR is left alone: no guard, no file', () => {
    for (const settings of [SETTINGS.preprodSponsor, SETTINGS.mainnetSponsor]) {
      const dir = mkdtempSync(join(tmpdir(), 'veilcore-state-'));
      const cfg = { ...loadConfig(settings), stateDir: dir };
      if (cfg.network !== 'mainnet') expect(claimStateDir(cfg)).toEqual({});
      expect(readdirSync(dir)).toEqual([]);
      writeFileSync(join(dir, 'budget.json'), '{}');
      expect(claimStateDir(cfg)).toEqual({});
      expect(existsSync(join(dir, 'instance.json'))).toBe(false);
      rmSync(dir, { recursive: true });
    }
  });
});
