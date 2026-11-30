// Tokens this browser kept before every registry token was held to the pins are checked again
// before a backup file is written (stamps.ts keepPinnedOnly; RSA review, 29 Nov 2026, F3), with
// real storage: a token kept while its signer was accepted is dropped once the signer is no
// longer pinned, even with the registry out of reach (review 1 of PR #258, F5).
// SPDX-License-Identifier: Apache-2.0

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { testTsa, type TestTsa } from './fixtures/test-stamps';

let tsa: TestTsa;
/** A certificate of anyone's making, named after DigiCert's real responder. */
let forger: TestTsa;
beforeAll(() => {
  tsa = testTsa('Pinned TSA');
  forger = testTsa('DigiCert SHA256 RSA4096 Timestamp Responder 2026 1');
});
afterAll(() => {
  tsa.done();
  forger.done();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('../config/tsa-pins.json');
  vi.resetModules();
});

/** The site as it loads with these pins (it reads its pins when its modules load). */
const siteWith = async (pins: readonly { name: string; certSha256: string }[]) => {
  vi.resetModules();
  vi.doMock('../config/tsa-pins.json', () => ({ default: { format: 'veilcore-tsa-pins/v1', pins: [...pins] } }));
  return import('./stamps');
};

/** localStorage that keeps what is written, as a browser's does. */
const realStorage = () => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  });
  return m;
};

describe('tokens kept before the pins applied to the registry', () => {
  it('are dropped from the next backup file once their signer is not pinned', async () => {
    const store = realStorage();
    const fp = 'cd'.repeat(32);
    const good = tsa.tokenFor(fp);
    const bad = forger.tokenFor(fp);
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.endsWith(`/proof/${fp}/instant`))
          return Promise.resolve(
            new Response(
              JSON.stringify({ status: 'stamped', tokens: [bad, good].map((token) => ({ kind: 'rfc3161', token })) }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            ),
          );
        return Promise.resolve(new Response('{}', { status: 404 }));
      }),
    );
    // Before: the "DigiCert" lookalike was accepted (it stands for a token kept before this change).
    const before = await siteWith([tsa.pin, forger.pin]);
    const first = JSON.stringify((await before.stampsForBackup([{ id: 'r1', recordFingerprint: fp }], {})) ?? {});
    expect(first).toContain(bad);
    expect(first).toContain(good);
    expect(store.has(before.STAMPS_KEY)).toBe(true);
    // After: only the real pin, and the registry out of reach, so only what was kept is used.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    const after = await siteWith([tsa.pin]);
    const second = JSON.stringify((await after.stampsForBackup([{ id: 'r1', recordFingerprint: fp }], {})) ?? {});
    expect(second).toContain(good);
    expect(second).not.toContain(bad);
    // And what this browser keeps no longer has it either.
    expect(store.get(after.STAMPS_KEY)).toBeDefined();
    const third = JSON.stringify((await after.stampsForBackup([{ id: 'r1', recordFingerprint: fp }], {})) ?? {});
    expect(third).not.toContain(bad);
  });
});
