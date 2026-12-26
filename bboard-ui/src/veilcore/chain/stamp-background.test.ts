// The background key-stamp tries wait while dating on Midnight is paused (midnight-reach.ts), so
// no record runs out of tries during a long pause, and go on by themselves once it resumes.
// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';

const reach = vi.hoisted(() => ({ now: 'unreachable', asked: 0 }));
const sent = vi.hoisted(() => ({ ids: [] as string[] }));

vi.mock('./midnight-reach', async (orig) => ({
  ...(await orig<typeof import('./midnight-reach')>()),
  checkMidnightReach: () => {
    reach.asked++;
    return Promise.resolve(reach.now);
  },
}));
vi.mock('./key-stamp', async (orig) => ({
  ...(await orig<typeof import('./key-stamp')>()),
  stampKey: (id: string) => {
    sent.ids.push(id);
    return Promise.resolve();
  },
}));
// The record's keys are here and not yet stamped; this is an app page, not a check page.
// records.ts listens for removed keys when it loads (record-keys.ts onKeysForgotten).
vi.mock('../record-keys', () => ({
  keysFor: () => ({}),
  onKeysForgotten: () => () => undefined,
  setRecordKept: () => undefined,
}));
vi.mock('../holder-guard', () => ({ holderRequestsPaused: () => false }));

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  sent.ids = [];
  reach.asked = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

describe('the background key stamp while dating on Midnight is paused', () => {
  it('waits without using a try, then goes on by itself once it resumes', async () => {
    const { noteStampFailure, stampRetries } = await import('./key-stamp');
    const { stampRetryTick } = await import('./stamp-background');
    const failed = noteStampFailure(
      'VEIL-A',
      'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.',
      { now: 0, background: true },
    );
    expect(failed.tries).toBe(1);

    reach.now = 'unreachable';
    await stampRetryTick();
    await stampRetryTick();
    expect(reach.asked).toBe(2);
    expect(sent.ids).toEqual([]);
    expect(stampRetries()['VEIL-A'].tries).toBe(1);

    reach.now = 'ok';
    await stampRetryTick();
    expect(sent.ids).toEqual(['VEIL-A']);
  });

  it('a stamp refused because dating turned paused between the check and the call uses up no try', async () => {
    const { noteStampFailure } = await import('./key-stamp');
    const { MIDNIGHT_PAUSED_TEXT } = await import('./midnight-reach');
    const first = noteStampFailure('VEIL-B', 'Failed to fetch', { now: 0 });
    expect(first.tries).toBe(1);
    const paused = noteStampFailure('VEIL-B', MIDNIGHT_PAUSED_TEXT, { now: 1 });
    expect(paused.tries).toBe(1);
    expect(paused.stopped).toBeUndefined();
    expect(paused.nextAt).toBeDefined();
    // With its name in front too, as a thrown MidnightPausedError reads.
    expect(noteStampFailure('VEIL-B', `MidnightPausedError: ${MIDNIGHT_PAUSED_TEXT}`, { now: 2 }).tries).toBe(1);
  });
});
