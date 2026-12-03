// mainnet-pins.ts is a copy of deployments/mainnet.json: this fails when they differ.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MAINNET_CLAIMS_CONTRACT, MAINNET_CONTRACT } from './config.js';
import { MAINNET_CLAIMS_PINS, MAINNET_KEY_CHANGEOVERS, MAINNET_MIN_HEIGHT, MAINNET_VEILCORE_PINS } from './mainnet-pins.js';

type Published = {
  network: string;
  contracts: {
    address: string;
    deployment: { transaction: string; block: number };
    circuits: Record<string, { verifierKey: string }>;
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

  it('the height no real mainnet is below is the newest deployment on record', () => {
    expect(MAINNET_MIN_HEIGHT).toBe(Math.max(...published.contracts.map((c) => c.deployment.block)));
  });
});

describe('keys about to change (MAINNET_KEY_CHANGEOVERS)', () => {
  it('each names a pinned contract and circuit, a hash that is not already the pin (or null), and a real date', () => {
    const pins = [MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS];
    for (const c of MAINNET_KEY_CHANGEOVERS) {
      const pin = pins.find((p) => p.address === c.contract);
      expect(pin, c.contract).toBeDefined();
      expect(c.circuit).toMatch(/^[A-Za-z0-9_]+$/);
      if (c.sha256 !== null) {
        expect(c.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(c.sha256).not.toBe(pin?.verifierKeys[c.circuit]);
      }
      expect(c.until).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isFinite(Date.parse(`${c.until}T00:00:00Z`))).toBe(true);
    }
  });
});
