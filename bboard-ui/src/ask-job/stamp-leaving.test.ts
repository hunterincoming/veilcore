// "Do it for me" and "Reload and try again" (review of #390): while this page is being left for
// the record's page, the job's stamp step sends nothing, so it must not be saved as done. It
// waits, and once the page is no longer being left it is tried for real.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEYS = { recordId: 'VEIL-J', recordSecret: 'aa'.repeat(32), recoverySecret: 'bb'.repeat(32), createdAt: 1 };
const anchored: string[] = [];
const sent: string[] = [];

vi.mock('../veilcore/records', () => ({
  allRecords: () => [{ id: 'VEIL-J' }],
  getRecord: (id: string) => (id === 'VEIL-J' ? { id, strainName: 'Test plant' } : undefined),
  isKeptOnDeviceOnly: () => false,
}));
vi.mock('../veilcore/record-keys', () => ({
  keysFor: (id: string) =>
    id === 'VEIL-J' ? { ...KEYS, ...(anchored.includes(id) ? { anchor: {} } : {}) } : undefined,
  ensureKeysFor: () => KEYS,
  hexBytes: (h: string) => new Uint8Array(h.length / 2),
  setAnchor: (id: string) => void anchored.push(id),
}));
vi.mock('../veilcore/chain/config', async (orig) => ({
  ...(await orig<typeof import('../veilcore/chain/config')>()),
  chainNotReady: () => undefined,
}));
vi.mock('../ask/hint', () => ({ isReceivedRecord: () => false }));
vi.mock('./capacity', () => ({ stampsLookUsed: () => false, tomorrowAt: (n: number) => n + 86_400_000 }));
vi.mock('../veilcore/chain/actions', () => ({
  identityOf: () => 'cc'.repeat(32),
  anchorOnChain: (_s: unknown, _r: unknown, o: { about: string[] }) => {
    sent.push(o.about[0]);
    return Promise.resolve({ txId: 't', txHash: 'h', blockHeight: 1, blockTime: 2 });
  },
}));

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  anchored.length = 0;
  sent.length = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});
afterEach(() => vi.useRealTimers());

describe('a “Do it for me” stamp step while the page is being left', () => {
  it('is not saved as done, waits, and is sent for real once the page stays', async () => {
    const { sendStamp } = await import('./senders');
    const { reloadToRetryStamp, stampRetries, LEAVE_GIVE_UP_MS, pageLeaving } =
      await import('../veilcore/chain/key-stamp');
    const job = { id: 'job-1' } as Parameters<typeof sendStamp>[0];

    reloadToRetryStamp('VEIL-OTHER', () => undefined);
    expect(pageLeaving()).toBe(true);
    const now = Date.now();
    const out = await sendStamp(job, 'VEIL-J', false);
    // Nothing was sent: not done, and not a failure; it is tried again after the wait.
    expect(out.kind).toBe('waiting');
    expect(out.kind === 'waiting' && out.at).toBeGreaterThan(now + LEAVE_GIVE_UP_MS);
    expect(sent).toEqual([]);
    expect(anchored).toEqual([]);
    expect(stampRetries()['VEIL-J']).toBeUndefined();

    // The page stayed (a "Leave this page?" prompt answered Stay): the next try sends it.
    vi.advanceTimersByTime(LEAVE_GIVE_UP_MS);
    expect(pageLeaving()).toBe(false);
    expect(await sendStamp(job, 'VEIL-J', false)).toEqual({ kind: 'done' });
    expect(sent).toEqual(['VEIL-J']);
    expect(anchored).toEqual(['VEIL-J']);
  });
});
