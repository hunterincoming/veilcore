// A second device still on keys that were changed on another device (hand-over.ts): Home says so
// (key-changed.ts), and opening the new backup there takes the new keys and moves what that device
// keeps per holder key (outbox.ts moveHolderStores). Only on the registry's own word that the old
// key was handed over TO THIS FILE'S KEY; otherwise the restore is refused and nothing moves. From
// the second and third reviews of the change of locks (4 Dec 2026). The third found a device
// switching to its own new file's key after someone else (a leaver holding the old backup) had
// moved the old key elsewhere: its unsent records then went under a key that held nothing, and
// VeilCore could never finish reversing the leaver's move.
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

const LEAVER = 'ef'.repeat(32);
const answer = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

/**
 * The registry (veilcore-api holder-move.js): with the old key handed over to `movedTo`, it answers
 * 410 key-changed to everything under it but the move, which only says where it went; with
 * `movedTo` undefined the old key is still in use, and a move with nothing staged waits.
 */
const registry = (movedTo: string | undefined) =>
  vi.fn((u: string, init?: RequestInit) => {
    const holder = new Headers(init?.headers).get('x-holder-key');
    if (holder === OLD && init?.method === 'POST' && String(u).endsWith('/api/holder/move')) {
      if (movedTo === undefined) return answer(409, { code: 'not-staged', waiting: 1 });
      const to = (JSON.parse(typeof init.body === 'string' ? init.body : '{}') as { to?: string }).to;
      return to === movedTo ? answer(200, { moved: true, already: true }) : answer(409, { code: 'moved-elsewhere' });
    }
    if (movedTo !== undefined && holder === OLD) return answer(410, { code: 'key-changed' });
    return answer(200, { records: [], nextCursor: null, limit: 1 });
  });
const calls = (f: ReturnType<typeof registry>) =>
  f.mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${new URL(String(u), 'http://x').pathname}`);

const newBackup = () =>
  new File([JSON.stringify({ format: 'veilcore-backup', version: 3, holderKey: NEW, records: [] })], 'b.json');

describe('a device on keys changed elsewhere opens the new backup', () => {
  it('takes the new keys, and what it kept moves with them', async () => {
    vi.stubGlobal('fetch', registry(NEW));
    const { restoreAny } = await import('./backup');
    const r = await restoreAny(newBackup());
    expect(r.holderKey).toBe('restored');
    expect(local.get('veilcore.holder.v1')).toBe(NEW);
    for (const name of ['veilcore.device-only.v1', 'veilcore.outbox.v1', 'veilcore.unsure.v1'])
      expect(Object.keys(JSON.parse(local.get(name)!) as object), name).toEqual([NEW]);
    const { deviceOnlyRecords } = await import('./outbox');
    expect(deviceOnlyRecords()).toHaveProperty('VEIL-D');
  });

  it('without the registry saying the old key was handed over: refused, nothing moves, no move is asked', async () => {
    const f = registry(undefined);
    vi.stubGlobal('fetch', f);
    const { restoreAny } = await import('./backup');
    await expect(restoreAny(newBackup())).rejects.toThrow('already using a different set of records');
    expect(local.get('veilcore.holder.v1')).toBe(OLD);
    expect(Object.keys(JSON.parse(local.get('veilcore.device-only.v1')!) as object)).toEqual([OLD]);
    // A key still in use is never sent a move: only the read that asks whether it was handed over.
    expect(calls(f)).toEqual(['GET /api/records']);
  });

  it('handed over to someone else’s key, not this file’s: refused plainly, the device keeps its old key and outbox', async () => {
    // A leaver holding the old backup moved the old key to their own key first. This device opens
    // the association's own new file (made for a change that never went through).
    local.set(
      'veilcore.handover.v1',
      JSON.stringify({ from: OLD, to: NEW, vault: 'A'.repeat(43), startedAt: 1, backedUpAt: 2 }),
    );
    const f = registry(LEAVER);
    vi.stubGlobal('fetch', f);
    const { restoreAny } = await import('./backup');
    const { enT } = await import('../i18n/translate');
    await expect(restoreAny(newBackup())).rejects.toThrow(enT.t('app.handover.restoreElsewhere'));
    expect(local.get('veilcore.holder.v1')).toBe(OLD);
    for (const name of ['veilcore.device-only.v1', 'veilcore.outbox.v1', 'veilcore.unsure.v1'])
      expect(Object.keys(JSON.parse(local.get(name)!) as object), name).toEqual([OLD]);
    // The change under way is kept, so its page can still show the codes for VeilCore.
    expect(JSON.parse(local.get('veilcore.handover.v1')!)).toMatchObject({ from: OLD, to: NEW });
    expect(calls(f)).toEqual(['GET /api/records', 'POST /api/holder/move']);
    // Said in every language (backup-words.ts).
    const { errorWords } = await import('../i18n/error-words');
    const { makeTranslator } = await import('../i18n/translate');
    const packs = {
      de: (await import('../i18n/app/de')).appDe,
      es: (await import('../i18n/app/es')).appEs,
      fr: (await import('../i18n/app/fr')).appFr,
      ja: (await import('../i18n/app/ja')).appJa,
    };
    for (const [lang, pack] of Object.entries(packs)) {
      const tr = makeTranslator(lang as keyof typeof packs, pack);
      const said = errorWords(new Error(enT.t('app.handover.restoreElsewhere')), tr);
      expect(said, lang).toBe(tr.t('app.handover.restoreElsewhere'));
      expect(said, lang).not.toBe(enT.t('app.handover.restoreElsewhere'));
    }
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

describe('a change this device had under way', () => {
  it('goes once the new backup is opened here, so no stale keys or codes are left', async () => {
    local.set(
      'veilcore.handover.v1',
      JSON.stringify({ from: OLD, to: NEW, vault: 'A'.repeat(43), startedAt: 1, backedUpAt: 2, blocked: 'elsewhere' }),
    );
    vi.stubGlobal('fetch', registry(NEW));
    const { restoreAny } = await import('./backup');
    await restoreAny(newBackup());
    expect(local.get('veilcore.holder.v1')).toBe(NEW);
    expect(local.has('veilcore.handover.v1')).toBe(false);
  });

  it('Home’s “on hold” notice goes when the new backup is opened here', async () => {
    vi.stubGlobal('fetch', registry(NEW));
    const held = await import('./key-changed');
    held.noteOnHold();
    const { restoreAny } = await import('./backup');
    await restoreAny(newBackup());
    expect(held.onHoldHere()).toBe(false);
  });

  it('one from another key is left alone', async () => {
    const other = { from: '12'.repeat(32), to: '34'.repeat(32), vault: 'A'.repeat(43), startedAt: 1 };
    local.set('veilcore.handover.v1', JSON.stringify(other));
    vi.stubGlobal('fetch', registry(NEW));
    const { restoreAny } = await import('./backup');
    await restoreAny(newBackup());
    expect(JSON.parse(local.get('veilcore.handover.v1')!)).toEqual(other);
  });
});

describe('only the registry’s exact word switches a device', () => {
  it('a move that answers anything but “already there” is not taken for it', async () => {
    // The read says the old key was handed over, but the move answers as if it had just moved now
    // (not "already"): not what a handed-over key answers, so nothing is switched.
    vi.stubGlobal(
      'fetch',
      vi.fn((u: string, init?: RequestInit) =>
        init?.method === 'POST' && String(u).endsWith('/api/holder/move')
          ? answer(200, { moved: true, records: 0, licences: 0 })
          : answer(410, { code: 'key-changed' }),
      ),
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
