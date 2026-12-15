// mainnet-pins.ts is a copy of deployments/mainnet.json: this fails when they differ.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MAINNET_CLAIMS_CONTRACT, MAINNET_CONTRACT } from './config.js';
import { changeoverProblems } from './endpoint-check.js';
import { MAINNET_AUTHORITY_WATCH, MAINNET_CLAIMS_PINS, MAINNET_KEY_CHANGEOVERS, MAINNET_MIN_HEIGHT, MAINNET_VEILCORE_PINS } from './mainnet-pins.js';

type Published = {
  network: string;
  contracts: {
    address: string;
    deployment: { transaction: string; block: number };
    circuits: Record<string, { verifierKey: string }>;
    maintenanceAuthority: { counter: number | null; retired: boolean };
  }[];
};

const published = JSON.parse(
  readFileSync(new URL('../../deployments/mainnet.json', import.meta.url), 'utf8'),
) as Published;

describe('what the sponsor knows about VeilCore on mainnet', () => {
  it.each([
    ['the main contract', MAINNET_VEILCORE_PINS, MAINNET_CONTRACT],
    ['the claims contract', MAINNET_CLAIMS_PINS, MAINNET_CLAIMS_CONTRACT],
  ])('%s: address, deployment and every verifier key are as deployments/mainnet.json has them', (_n, pins, address) => {
    expect(published.network).toBe('mainnet');
    expect(pins.address).toBe(address);
    const c = published.contracts.find((x) => x.address === address);
    expect(c).toBeDefined();
    expect(pins.deployTx).toBe(c?.deployment.transaction);
    expect(pins.deployBlock).toBe(c?.deployment.block);
    expect(pins.verifierKeys).toEqual(
      Object.fromEntries(Object.entries(c?.circuits ?? {}).map(([name, k]) => [name, k.verifierKey])),
    );
    expect(Object.keys(pins.verifierKeys).length).toBeGreaterThan(0);
  });

  it('the authority watch has each contract’s counter as deployments/mainnet.json has it (null only when retired)', () => {
    expect(MAINNET_AUTHORITY_WATCH.length).toBeGreaterThan(0);
    for (const w of MAINNET_AUTHORITY_WATCH) {
      const c = published.contracts.find((x) => x.address === w.pins.address);
      expect(c, w.pins.address).toBeDefined();
      expect(w.counter).toBe(c?.maintenanceAuthority.counter);
      if (w.counter === null) expect(c?.maintenanceAuthority.retired).toBe(true);
      // the pins it compares keys with are this file's, so the check above covers them
      expect([MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS]).toContain(w.pins);
    }
  });

  it('the height no real mainnet is below is the newest deployment on record', () => {
    expect(MAINNET_MIN_HEIGHT).toBe(Math.max(...published.contracts.map((c) => c.deployment.block)));
  });
});

describe('keys about to change (MAINNET_KEY_CHANGEOVERS)', () => {
  it('every entry is one the code allows now: pinned contract, 14 days at most, ending within 14 days, null only for a pinned circuit', () => {
    // Not a clock trap: an entry that passes today only gets closer to its end, and once its
    // window is over it is no longer accepted but is still not a problem.
    expect(changeoverProblems(MAINNET_KEY_CHANGEOVERS, [MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS], Date.now())).toEqual([]);
  });
});
