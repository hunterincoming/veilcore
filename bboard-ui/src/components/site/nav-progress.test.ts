// The bar across the top counts what the screen waits for (NavProgress.tsx), and the landing
// page fetches nothing ahead when the connection asks to save data (App.tsx savingData).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { loadsWaiting, trackLoad } from './NavProgress';

describe('what the screen is waiting for', () => {
  it('counts each load until it settles, failed ones too', async () => {
    let ok!: () => void;
    let fail!: (e: Error) => void;
    const a = trackLoad(new Promise<void>((r) => (ok = r)));
    const b = trackLoad(new Promise<void>((_, r) => (fail = r)));
    expect(loadsWaiting()).toBe(2);
    ok();
    await a;
    expect(loadsWaiting()).toBe(1);
    fail(new Error('no signal'));
    await b.catch(() => undefined);
    await Promise.resolve();
    expect(loadsWaiting()).toBe(0);
  });
});

describe('fetching ahead', () => {
  it('not when the browser asks to save data, or on 2G', async () => {
    const { savingData } = await import('../../App');
    expect(savingData({ saveData: true, effectiveType: '4g' })).toBe(true);
    expect(savingData({ effectiveType: '2g' })).toBe(true);
    expect(savingData({ effectiveType: 'slow-2g' })).toBe(true);
    expect(savingData({ effectiveType: '3g' })).toBe(false);
    expect(savingData({ effectiveType: '4g', saveData: false })).toBe(false);
    // A browser without the Network Information API (Safari, Firefox): fetched ahead.
    expect(savingData(undefined)).toBe(false);
  });
});
