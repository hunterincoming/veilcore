// The screen kept on while this device proves (wake-lock.ts): taken at the start, let go at the
// end, taken again when the page comes back on screen while still proving, and nothing at all
// where the browser has no Screen Wake Lock.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { keepScreenOn } from './wake-lock';

const flush = () => new Promise((r) => setTimeout(r, 0));

const fakes = (opts: { refuse?: boolean } = {}) => {
  const sentinels: { released: boolean; release: () => Promise<void> }[] = [];
  let requests = 0;
  const nav = {
    wakeLock: {
      request: (type: 'screen') => {
        expect(type).toBe('screen');
        requests += 1;
        if (opts.refuse) return Promise.reject(new Error('NotAllowedError'));
        const s = {
          released: false,
          release: () => {
            s.released = true;
            return Promise.resolve();
          },
        };
        sentinels.push(s);
        return Promise.resolve(s);
      },
    },
  };
  const listeners = new Set<() => void>();
  const doc = {
    visibilityState: 'visible' as string,
    addEventListener: (_: 'visibilitychange', fn: () => void) => void listeners.add(fn),
    removeEventListener: (_: 'visibilitychange', fn: () => void) => void listeners.delete(fn),
  };
  const show = (state: 'visible' | 'hidden') => {
    doc.visibilityState = state;
    // The browser lets go of the lock by itself when the page is hidden.
    if (state === 'hidden') for (const s of sentinels) s.released = true;
    listeners.forEach((l) => l());
  };
  return { nav, doc, sentinels, show, listeners, requests: () => requests };
};

describe('keep the screen on while proving', () => {
  it('takes the lock at the start and lets go of it at the end', async () => {
    const f = fakes();
    const release = keepScreenOn(f.nav, f.doc);
    await flush();
    expect(f.requests()).toBe(1);
    expect(f.sentinels[0].released).toBe(false);
    release();
    await flush();
    expect(f.sentinels[0].released).toBe(true);
    expect(f.listeners.size).toBe(0);
    // Letting go twice is harmless.
    release();
  });

  it('takes it again when the page comes back on screen while still proving, and not after', async () => {
    const f = fakes();
    const release = keepScreenOn(f.nav, f.doc);
    await flush();
    f.show('hidden');
    await flush();
    expect(f.requests()).toBe(1);
    f.show('visible');
    await flush();
    expect(f.requests()).toBe(2);
    expect(f.sentinels[1].released).toBe(false);
    release();
    await flush();
    expect(f.sentinels[1].released).toBe(true);
    f.show('hidden');
    f.show('visible');
    await flush();
    expect(f.requests()).toBe(2);
  });

  it('a lock granted after the proof ended is let go at once', async () => {
    const f = fakes();
    const release = keepScreenOn(f.nav, f.doc);
    release(); // before the request has answered
    await flush();
    expect(f.sentinels[0].released).toBe(true);
  });

  it('no Screen Wake Lock, or a refused one: nothing happens and nothing throws', async () => {
    expect(() => keepScreenOn({}, fakes().doc)()).not.toThrow();
    expect(() => keepScreenOn(undefined, undefined)()).not.toThrow();
    const f = fakes({ refuse: true });
    const release = keepScreenOn(f.nav, f.doc);
    await flush();
    expect(f.requests()).toBe(1);
    expect(() => release()).not.toThrow();
  });

  it('a page that starts hidden asks only once it is shown', async () => {
    const f = fakes();
    f.doc.visibilityState = 'hidden';
    const release = keepScreenOn(f.nav, f.doc);
    await flush();
    expect(f.requests()).toBe(0);
    f.show('visible');
    await flush();
    expect(f.requests()).toBe(1);
    release();
  });
});
