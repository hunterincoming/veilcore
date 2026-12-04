// A second device still on keys that were changed on another device (hand-over.ts): Home says so
// (key-changed.ts), and opening the new backup there takes the new keys and moves what that device
// keeps per holder key (outbox.ts moveHolderStores). Only on the registry's own word that the old
// key was handed over; otherwise the restore is refused as before and nothing moves. From the
// second review of the change of locks (4 Dec 2026).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stubWebLocks } from './fixtures/web-locks';

const local = new Map<string, string>();
const OLD = 'ab'.repeat(32);
const NEW = 'cd'.repeat(32);

beforeEach(() => {
  vi.resetModules();
  local.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
    key: (i: number) => [...local.keys()][i] ?? null,
    get length() {
      return local.size;
    },
  });
  vi.stubGlobal('indexedDB', { deleteDatabase: () => undefined });
  stubWebLocks();
  local.set('veilcore.holder.v1', OLD);
  local.set(
    'veilcore.device-only.v1',
    JSON.stringify({ [OLD]: { 'VEIL-D': { id: 'VEIL-D', strainName: 'only here', deviceOnly: true } } }),
  );
  local.set('veilcore.outbox.v1', JSON.stringify({ [OLD]: { 'VEIL-W': { id: 'VEIL-W', strainName: 'waiting' } } }));
  local.set('veilcore.unsure.v1', JSON.stringify({ [OLD]: { 'VEIL-U': { correctionId: 'VEIL-C' } } }));
});

/** The registry: 410 key-changed for the old key when `changed`, an ordinary answer otherwise. */
const registry = (changed: boolean) =>
  vi.fn((_u: string, init?: RequestInit) => {
    const holder = new Headers(init?.headers).get('x-holder-key');
    if (changed && holder === OLD)
      return Promise.resolve(new Response(JSON.stringify({ code: 'key-changed' }), { status: 410 }));
    return Promise.resolve(new Response(JSON.stringify({ records: [], nextCursor: null, limit: 1 }), { status: 200 }));
  });

const newBackup = () =>
  new File([JSON.stringify({ format: 'veilcore-backup', version: 3, holderKey: NEW, records: [] })], 'b.json');

describe('a device on keys changed elsewhere opens the new backup', () => {
  it('takes the new keys, and what it kept moves with them', async () => {
    vi.stubGlobal('fetch', registry(true));
    const { restoreAny } = await import('./backup');
    const r = await restoreAny(newBackup());
    expect(r.holderKey).toBe('restored');
    expect(local.get('veilcore.holder.v1')).toBe(NEW);
    for (const name of ['veilcore.device-only.v1', 'veilcore.outbox.v1', 'veilcore.unsure.v1'])
      expect(Object.keys(JSON.parse(local.get(name)!) as object), name).toEqual([NEW]);
    const { deviceOnlyRecords } = await import('./outbox');
    expect(deviceOnlyRecords()).toHaveProperty('VEIL-D');
  });

  it('without the registry saying the old key was handed over: refused, nothing moves', async () => {
    vi.stubGlobal('fetch', registry(false));
    const { restoreAny } = await import('./backup');
    await expect(restoreAny(newBackup())).rejects.toThrow('already using a different set of records');
    expect(local.get('veilcore.holder.v1')).toBe(OLD);
    expect(Object.keys(JSON.parse(local.get('veilcore.device-only.v1')!) as object)).toEqual([OLD]);
  });

  it('offline: not known, so not switched', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    const { restoreAny } = await import('./backup');
    await expect(restoreAny(newBackup())).rejects.toThrow('already using a different set of records');
    expect(local.get('veilcore.holder.v1')).toBe(OLD);
  });
});

describe('a browser that keeps nothing', () => {
  it('moves the outbox it holds in memory too', async () => {
    local.clear();
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    });
    vi.stubGlobal('indexedDB', { deleteDatabase: () => undefined });
    const holder = await import('./holder');
    const outbox = await import('./outbox');
    expect(holder.holderKey()).toMatch(/^[0-9a-f]{64}$/); // session-only key
    const from = holder.holderKeyIfAny()!;
    outbox.putInOutbox([{ id: 'VEIL-MEM', strainName: 'typed, not sent' }]);
    expect(outbox.outboxRecords()).toHaveProperty('VEIL-MEM');
    outbox.moveHolderStores(from, NEW);
    expect(outbox.outboxRecords()).toEqual({});
    holder.forgetHolderKey();
    // The session-only key is set again as the new one, as a switch does.
    vi.spyOn(holder, 'holderKeyIfAny').mockReturnValue(NEW);
    const moved = await import('./outbox');
    expect(moved.outboxRecords()).toHaveProperty('VEIL-MEM');
  });
});
