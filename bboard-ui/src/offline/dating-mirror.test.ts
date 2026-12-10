// The offline worker's copy (dating-mirror.ts) is written 400 ms after it is asked for: never with
// a holder key that is no longer stored by then (Start over or Remove in another tab).
// SPDX-License-Identifier: Apache-2.0
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const browser = () => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
  vi.stubGlobal('window', { SyncManager: class {} });
  vi.stubGlobal('navigator', { serviceWorker: {} });
  const open = vi.fn(() => {
    throw new Error('not in this test');
  });
  vi.stubGlobal('indexedDB', { open });
  return { m, open };
};

it('a key taken away before the copy is written: no copy, under it or any other', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const { m, open } = browser();
  const old = 'ab'.repeat(32);
  m.set('veilcore.holder.v1', old);
  const { mirrorDatingQueue } = await import('./dating-mirror');
  mirrorDatingQueue(old, [{ id: 'VEIL-OLD', recordFingerprint: 'f'.repeat(64) }]);
  m.clear(); // wiped in another tab, inside the 400 ms
  await vi.advanceTimersByTimeAsync(500);
  expect(open).not.toHaveBeenCalled();
});

it('the key still stored: the copy is written', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const { m, open } = browser();
  const key = 'cd'.repeat(32);
  m.set('veilcore.holder.v1', key);
  const { mirrorDatingQueue } = await import('./dating-mirror');
  mirrorDatingQueue(key, [{ id: 'VEIL-NEW', recordFingerprint: 'f'.repeat(64) }]);
  await vi.advanceTimersByTimeAsync(500);
  expect(open).toHaveBeenCalledTimes(1);
});
