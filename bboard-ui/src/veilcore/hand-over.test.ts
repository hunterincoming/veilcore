// Change the locks (hand-over.ts, docs/change-keys.md; security review B1): the same bytes sealed
// again under a new vault key, every row staged before one move, a change that stops part way
// picked up with the same new keys, nothing sent for a row this browser can't open, and this
// browser switched to the new keys only once the registry says the move went through. The
// registry is a stand-in with the real one's answers (veilcore-api holder-move.js).
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const local = new Map<string, string>();

vi.mock('./account-copy', () => ({
  accountState: () => ({ kind: 'off' }),
  deleteAccountCopy: vi.fn(),
  forgetAccountOnThisDevice: vi.fn(() => Promise.resolve()),
}));
vi.mock('./api-store', () => ({ clearSealedState: vi.fn() }));

type Row = { id: string; sealed?: { v: 1; alg: 'A256GCM'; kid: string; iv: string; ct: string } };

/** The registry's answers for a change of keys, kept in memory (holder-move.js). */
const standIn = () => {
  const held = new Map<string, { records: Row[]; licenses: Row[] }>();
  const staged = new Map<string, Row>();
  const retired = new Map<string, string>();
  /** After an operator's reversal: the old key may read, and stage for and move to allowTo only. */
  const holds = new Map<string, string>();
  /** What a move took, for a reversal to put back (the registry's snapshot). */
  const snapshots = new Map<string, { records: Row[]; licenses: Row[] }>();
  /** Copies the operator still has to put back for a key: its move waits (423 kept-copies). */
  const kept = new Map<string, number>();
  /** The next move answers 503 (the registry down for a moment). */
  let down = 0;
  /** An older registry, from before changing keys: no such route. */
  let older = false;
  let offlineAfterPuts = Infinity;
  let puts = 0;
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  // eslint-disable-next-line @typescript-eslint/require-await -- a stand-in for fetch, which is async
  const fetchImpl = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const holder = new Headers(init?.headers).get('x-holder-key') ?? '';
    const method = init?.method ?? 'GET';
    if (older && url.pathname === '/api/holder/move') return reply(404, { error: 'not found' });
    if (retired.has(holder) && !(method === 'POST' && url.pathname === '/api/holder/move'))
      return reply(410, { code: 'key-changed' });
    const mine = held.get(holder) ?? { records: [], licenses: [] };
    const kind = url.pathname.split('/')[2] as 'records' | 'licenses';
    if (method === 'GET' && (kind === 'records' || kind === 'licenses'))
      return reply(200, { [kind]: mine[kind], nextCursor: null, limit: 100 });
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    const allowTo = holds.get(holder);
    if (allowTo !== undefined && !(url.pathname === '/api/holder/move' && body.to === allowTo))
      return reply(423, { code: 'on-hold', until: '2026-12-07T12:00:00.000Z' });
    if (method === 'PUT' && url.pathname === '/api/holder/move') {
      if (typeof body.to !== 'string') return reply(400, { error: 'to must be the new holder key' });
      if (++puts > offlineAfterPuts) throw new TypeError('Failed to fetch');
      for (const r of body.rows as Row[]) staged.set(`${String(body.kind)}:${r.id}`, r);
      return reply(200, { staged: (body.rows as Row[]).length, rejected: [], waiting: 0 });
    }
    if (method === 'POST' && url.pathname === '/api/holder/move') {
      const to = String(body.to);
      if (down > 0) {
        down--;
        return reply(503, { error: 'unavailable' });
      }
      if ((kept.get(holder) ?? 0) > 0) return reply(423, { code: 'kept-copies', kept: kept.get(holder) });
      if (retired.has(holder))
        return retired.get(holder) === to
          ? reply(200, { moved: true, already: true })
          : reply(409, { code: 'moved-elsewhere' });
      const all = [
        ...mine.records.map((r) => `records:${r.id}`),
        ...mine.licenses.map((r) => `licenses:${r.id}`),
      ].filter((k) => !staged.has(k));
      if (all.length) return reply(409, { code: 'not-staged', waiting: all.length });
      held.set(to, {
        records: mine.records.map((r) => staged.get(`records:${r.id}`)!),
        licenses: mine.licenses.map((r) => staged.get(`licenses:${r.id}`)!),
      });
      snapshots.set(holder, mine);
      held.delete(holder);
      retired.set(holder, to);
      holds.delete(holder);
      return reply(200, { moved: true, records: mine.records.length, licences: mine.licenses.length });
    }
    return reply(404, { error: 'not found' });
  });
  return {
    held,
    retired,
    fetchImpl,
    /** The operator has copies to put back for `from` (or none, with 0). */
    keepCopies: (from: string, n: number) => void kept.set(from, n),
    /** The next `n` moves answer 503. */
    downFor: (n: number) => void (down = n),
    /** Someone else holding the old key moved everything to their own key first. */
    leaverMoves: (from: string, to: string) => {
      const rows = held.get(from) ?? { records: [], licenses: [] };
      snapshots.set(from, rows);
      held.set(to, rows);
      held.delete(from);
      retired.set(from, to);
    },
    /** The operator's reversal: the rows back under `from`, the other key retired, `from` held for allowTo. */
    reverse: (from: string, allowTo: string) => {
      const to = retired.get(from)!;
      held.set(from, snapshots.get(from)!);
      held.delete(to);
      retired.delete(from);
      retired.set(to, from);
      holds.set(from, allowTo);
    },
    olderRegistry: () => {
      older = true;
    },
    /** The operator points the hold at another new key. */
    repoint: (from: string, allowTo: string) => {
      holds.set(from, allowTo);
    },
    offlineAfter: (n: number) => {
      offlineAfterPuts = n;
      puts = 0;
    },
    puts: () => fetchImpl.mock.calls.filter(([, i]) => i?.method === 'PUT').length,
  };
};

const OLD_HOLDER = 'ab'.repeat(32);

beforeEach(() => {
  vi.resetModules();
  local.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
  });
  vi.stubGlobal('indexedDB', { deleteDatabase: () => undefined });
});

/** A browser with a holder key, a vault key and `n` sealed records and one licence at the stand-in. */
const holderWith = async (registry: ReturnType<typeof standIn>, n: number) => {
  const vault = await import('./vault');
  const holder = await import('./holder');
  holder.setHolderKey(OLD_HOLDER);
  const key = vault.newVaultKeyValue();
  vault.setVaultKey(key);
  const records: Row[] = [];
  for (let i = 0; i < n; i++) {
    records.push({
      id: `VEIL-${i}`,
      sealed: await vault.sealRow('records', `VEIL-${i}`, { strainName: `Plant ${i}` }),
    });
  }
  const licenses: Row[] = [{ id: 'LIC-1', sealed: await vault.sealRow('licenses', 'LIC-1', { terms: 'private' }) }];
  registry.held.set(OLD_HOLDER, { records, licenses });
  vi.stubGlobal('fetch', registry.fetchImpl);
  return { key, vault, holder };
};

/**
 * The new file was saved and checked (the page's step 1), without a file in a unit test, and
 * step 2 confirmed unless `confirmed: false`.
 */
const markBackedUp = (confirmed = true) => {
  const p = JSON.parse(local.get('veilcore.handover.v1')!) as Record<string, unknown>;
  local.set(
    'veilcore.handover.v1',
    JSON.stringify({ ...p, backedUpAt: Date.now(), ...(confirmed ? { confirmedAt: Date.now() } : {}) }),
  );
};

describe('sealing again under a new key', () => {
  it('is the same bytes under the new kid; the old key opens nothing of it', async () => {
    const vault = await import('./vault');
    const from = vault.newVaultKeyValue();
    const to = vault.newVaultKeyValue();
    vault.setVaultKey(from);
    const box = await vault.sealRow('records', 'VEIL-X', { strainName: 'Secret', notes: 'n' });
    const again = await vault.resealWith('records', 'VEIL-X', box, from, to);
    expect(again).not.toBeNull();
    expect(again!.kid).toBe(await vault.vaultKidOf(to));
    expect(again!.ct.length).toBe(box.ct.length);
    expect(again!.iv).not.toBe(box.iv);
    vault.setVaultKey(to);
    expect(await vault.openRow('records', 'VEIL-X', again)).toEqual({
      ok: true,
      value: { strainName: 'Secret', notes: 'n' },
    });
    // Bound to its row: the box opens as no other id.
    expect((await vault.openRow('records', 'VEIL-Y', again)).ok).toBe(false);
    // A box under a key this browser doesn't have: not sealed again.
    expect(await vault.resealWith('records', 'VEIL-X', box, to, from)).toBeNull();
  });
});

describe('changing the locks', () => {
  it('stages every row, moves once, then this browser holds only the new keys', async () => {
    const registry = standIn();
    const { key: oldVault, vault, holder } = await holderWith(registry, 3);
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    expect(p.from).toBe(OLD_HOLDER);
    expect(p.to).toMatch(/^[0-9a-f]{64}$/);
    expect(p.to).not.toBe(OLD_HOLDER);
    expect(p.vault).not.toBe(oldVault);
    // Kept before anything is sent, and the same change is picked up again.
    expect(h.beginHandOver()).toEqual(p);
    expect(registry.fetchImpl).not.toHaveBeenCalled();
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'notBackedUp' });
    markBackedUp();

    const steps: string[] = [];
    const done = await h.runHandOver((s) => steps.push(s.kind));
    expect(done).toEqual({});
    expect(steps).toEqual(expect.arrayContaining(['reading', 'sealing', 'sending', 'moving', 'finishing']));
    expect(holder.holderKeyIfAny()).toBe(p.to);
    expect(vault.vaultKeyIfAny()).toBe(p.vault);
    expect(vault.vaultNeedsBackup()).toBe(false); // the checked file holds it
    expect(h.pendingHandOver()).toBeUndefined();
    expect(registry.retired.get(OLD_HOLDER)).toBe(p.to);
    // What moved opens with the new key, and is what was there.
    const moved = registry.held.get(p.to)!;
    expect(moved.records).toHaveLength(3);
    for (const r of moved.records) {
      expect(r.sealed!.kid).toBe(await vault.vaultKidOf(p.vault));
      expect(await vault.openRow('records', r.id, r.sealed)).toEqual({
        ok: true,
        value: { strainName: `Plant ${r.id.slice(5)}` },
      });
    }
    expect(await vault.openRow('licenses', 'LIC-1', moved.licenses[0].sealed)).toEqual({
      ok: true,
      value: { terms: 'private' },
    });
  });

  it('a phone that loses signal part way loses nothing, and carries on with the same new keys', async () => {
    const registry = standIn();
    await holderWith(registry, 450); // three staging requests of records
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    markBackedUp();
    registry.offlineAfter(1);
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'offline' });
    // Nothing moved; the change is still here, with the same new keys.
    expect(registry.retired.size).toBe(0);
    expect(registry.held.get(OLD_HOLDER)!.records).toHaveLength(450);
    expect(h.pendingHandOver()).toMatchObject({ from: p.from, to: p.to, vault: p.vault });
    registry.offlineAfter(Infinity);
    await h.runHandOver();
    expect(registry.retired.get(OLD_HOLDER)).toBe(p.to);
    expect(registry.held.get(p.to)!.records).toHaveLength(450);
  });

  it('a row this browser can’t open stops it before anything is sent', async () => {
    const registry = standIn();
    const { vault, key: mine } = await holderWith(registry, 2);
    // One record locked under a key this browser never had (another device's, say).
    vault.setVaultKey(vault.newVaultKeyValue());
    const locked = await vault.sealRow('records', 'VEIL-LOCKED', { strainName: 'x' });
    vault.setVaultKey(mine);
    registry.held.get(OLD_HOLDER)!.records.push({ id: 'VEIL-LOCKED', sealed: locked });
    const h = await import('./hand-over');
    h.beginHandOver();
    markBackedUp();
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'locked', count: 1 });
    expect(registry.puts()).toBe(0);
    expect(registry.retired.size).toBe(0);
  });

  it('what this browser keeps per holder key moves with it: a document kept on this device only survives', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const doc = {
      id: 'DOC-LOCAL',
      deviceOnly: true,
      strainName: 'Lab report kept here',
      recordFingerprint: 'ef'.repeat(32),
    };
    local.set(
      'veilcore.device-only.v1',
      JSON.stringify({ [OLD_HOLDER]: { 'DOC-LOCAL': doc }, ['cd'.repeat(32)]: { X: {} } }),
    );
    local.set('veilcore.device-only-backup.v1', JSON.stringify({ [OLD_HOLDER]: { 'DOC-LOCAL': 'ef'.repeat(32) } }));
    local.set('veilcore.unsure.v1', JSON.stringify({ [OLD_HOLDER]: { 'VEIL-0': { correctionId: 'VEIL-C' } } }));
    const outbox = await import('./outbox');
    expect(outbox.deviceOnlyRecords()).toHaveProperty('DOC-LOCAL');
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    markBackedUp();
    await h.runHandOver();
    // Read through the code that reads it, under the new key: still there.
    expect(outbox.deviceOnlyRecords()['DOC-LOCAL']).toMatchObject({ strainName: 'Lab report kept here' });
    const all = JSON.parse(local.get('veilcore.device-only.v1')!) as Record<string, unknown>;
    expect(Object.keys(all).sort()).toEqual(['cd'.repeat(32), p.to].sort()); // another set's left as it was
    expect(JSON.parse(local.get('veilcore.unsure.v1')!)).toEqual({ [p.to]: { 'VEIL-0': { correctionId: 'VEIL-C' } } });
    expect(JSON.parse(local.get('veilcore.device-only-backup.v1')!)).toHaveProperty(p.to);
  });

  it('lists every store the code keeps per holder key', async () => {
    const { PER_HOLDER_STORES } = await import('./hand-over');
    const src = readFileSync(new URL('./outbox.ts', import.meta.url), 'utf8');
    const names = new Map([...src.matchAll(/const ([A-Z_]+) = '(veilcore\.[^']+)'/g)].map((m) => [m[1], m[2]]));
    const perHolder = new Set(
      [...src.matchAll(/(?:mine<[^>]*>|setMine|pairsIn|dropPairs|keepPair)\(([A-Z_]+)/g)].map((m) => names.get(m[1])),
    );
    perHolder.delete(undefined);
    expect(perHolder.size).toBeGreaterThanOrEqual(5);
    for (const n of perHolder) expect(PER_HOLDER_STORES).toContain(n);
    expect(readFileSync(new URL('./records.ts', import.meta.url), 'utf8')).toContain(
      "UNSURE_KEY = 'veilcore.unsure.v1'",
    );
    expect(PER_HOLDER_STORES).toContain('veilcore.unsure.v1');
  });

  it('waits while records made here haven’t reached VeilCore yet', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    local.set(
      'veilcore.outbox.v1',
      JSON.stringify({ [OLD_HOLDER]: { 'VEIL-NEW': { id: 'VEIL-NEW', strainName: 'x' } } }),
    );
    const h = await import('./hand-over');
    expect(() => h.beginHandOver()).toThrow(expect.objectContaining({ words: 'waiting', count: 1 }));
    expect(h.pendingHandOver()).toBeUndefined();
    expect(registry.fetchImpl).not.toHaveBeenCalled();
  });

  it('nothing is sent by itself on opening the app unless step 2 was confirmed', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    h.beginHandOver();
    markBackedUp(false);
    expect(await h.finishIfMoved()).toBe(false);
    expect(registry.fetchImpl).not.toHaveBeenCalled();
    h.confirmHandOver();
    expect(h.pendingHandOver()?.confirmedAt).toBeTypeOf('number');
  });

  it('the stored form of a key is what the registry keeps (veilcore-api holder-key.js)', async () => {
    const { createHash } = await import('node:crypto');
    const h = await import('./hand-over');
    expect(await h.storedFormOf(OLD_HOLDER.toUpperCase())).toBe(
      `h1:${createHash('sha256').update(`veilcore:holder-key:v1:${OLD_HOLDER}`).digest('hex')}`,
    );
  });

  it('a move that went through before the tab closed is finished on the next start', async () => {
    const registry = standIn();
    const { holder, vault } = await holderWith(registry, 1);
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    markBackedUp();
    // Everything went through at the registry; the tab closed before this browser switched.
    registry.held.set(p.to, registry.held.get(OLD_HOLDER)!);
    registry.retired.set(OLD_HOLDER, p.to);
    expect(await h.finishIfMoved()).toBe(true);
    expect(holder.holderKeyIfAny()).toBe(p.to);
    expect(vault.vaultKeyIfAny()).toBe(p.vault);
    expect(h.pendingHandOver()).toBeUndefined();
    // Nothing under way: nothing is asked.
    registry.fetchImpl.mockClear();
    expect(await h.finishIfMoved()).toBe(false);
    expect(registry.fetchImpl).not.toHaveBeenCalled();
  });

  it('keys already handed to someone else’s new keys: said plainly, nothing changes here', async () => {
    const registry = standIn();
    const { holder } = await holderWith(registry, 1);
    const h = await import('./hand-over');
    h.beginHandOver();
    markBackedUp();
    registry.retired.set(OLD_HOLDER, 'cd'.repeat(32));
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'elsewhere' });
    expect(holder.holderKeyIfAny()).toBe(OLD_HOLDER);
  });

  it('the leaver moves first; once VeilCore reverses it, Carry on finishes the change, start to finish', async () => {
    const registry = standIn();
    const { holder, vault } = await holderWith(registry, 3);
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    markBackedUp();
    // Someone who left, holding the old backup file, changes the locks to their own key first.
    const LEAVER = 'ef'.repeat(32);
    registry.leaverMoves(OLD_HOLDER, LEAVER);
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'elsewhere' });
    // This device keeps the old keys and the change under way (its codes go to VeilCore).
    expect(holder.holderKeyIfAny()).toBe(OLD_HOLDER);
    expect(h.pendingHandOver()).toMatchObject({ from: OLD_HOLDER, to: p.to, vault: p.vault });
    // VeilCore reverses it and holds the old key for this device's new key. Nothing was staged
    // for it before, so the first try waits for staging, and the page reads, seals and stages.
    registry.reverse(OLD_HOLDER, p.to);
    expect(registry.held.has(LEAVER)).toBe(false);
    await h.runHandOver();
    expect(holder.holderKeyIfAny()).toBe(p.to);
    expect(vault.vaultKeyIfAny()).toBe(p.vault);
    expect(h.pendingHandOver()).toBeUndefined();
    expect(registry.retired.get(OLD_HOLDER)).toBe(p.to);
    const moved = registry.held.get(p.to)!;
    expect(moved.records).toHaveLength(3);
    for (const r of moved.records) expect((await vault.openRow('records', r.id, r.sealed)).ok).toBe(true);
  });

  it('the leaver moves first, before this device ever started: new locks are still made, with both codes, and the change finishes after the reversal', async () => {
    const registry = standIn();
    const { holder, vault } = await holderWith(registry, 2);
    // A record made here that hadn't reached VeilCore: it can't go under the refused key.
    local.set(
      'veilcore.outbox.v1',
      JSON.stringify({ [OLD_HOLDER]: { 'VEIL-NEW': { id: 'VEIL-NEW', strainName: 'made here' } } }),
    );
    const LEAVER = 'ef'.repeat(32);
    registry.leaverMoves(OLD_HOLDER, LEAVER);
    const h = await import('./hand-over');
    expect(h.pendingHandOver()).toBeUndefined();
    // Step 1: refused by the server, but the new keys are made and kept, marked why.
    const started = await h.startHandOver();
    expect(started.blocked).toMatchObject({ words: 'elsewhere' });
    const p = started.pending;
    expect(p).toMatchObject({ from: OLD_HOLDER, blocked: 'elsewhere' });
    expect(p.to).toMatch(/^[0-9a-f]{64}$/);
    expect(h.pendingHandOver()).toEqual(p);
    // The two codes VeilCore needs: the old key's stored form and the new key's.
    const codes = { old: await h.storedFormOf(p.from), new: await h.storedFormOf(p.to) };
    expect(codes.old).toMatch(/^h1:[0-9a-f]{64}$/);
    expect(codes.new).not.toBe(codes.old);
    markBackedUp();
    // Before the reversal, Carry on says so and changes nothing.
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'elsewhere' });
    expect(holder.holderKeyIfAny()).toBe(OLD_HOLDER);
    // VeilCore reverses it, naming this device's new key (the second code), and Carry on finishes.
    registry.reverse(OLD_HOLDER, p.to);
    await h.runHandOver();
    expect(holder.holderKeyIfAny()).toBe(p.to);
    expect(vault.vaultKeyIfAny()).toBe(p.vault);
    expect(registry.retired.get(OLD_HOLDER)).toBe(p.to);
    expect(registry.held.get(p.to)!.records).toHaveLength(2);
    // The record waiting here moved to the new key, to be sent from there.
    expect(Object.keys(JSON.parse(local.get('veilcore.outbox.v1')!) as object)).toEqual([p.to]);
  });

  it('held for another key after a reversal, before this device started: new locks still made; once VeilCore names them, it finishes', async () => {
    const registry = standIn();
    const { holder } = await holderWith(registry, 1);
    registry.leaverMoves(OLD_HOLDER, 'ef'.repeat(32));
    registry.reverse(OLD_HOLDER, 'cd'.repeat(32));
    const h = await import('./hand-over');
    const started = await h.startHandOver();
    expect(started.blocked).toMatchObject({ words: 'onHold' });
    expect(started.pending).toMatchObject({ from: OLD_HOLDER, blocked: 'onHold' });
    markBackedUp();
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'onHold' });
    registry.repoint(OLD_HOLDER, started.pending.to);
    await h.runHandOver();
    expect(holder.holderKeyIfAny()).toBe(started.pending.to);
  });

  it('after the reversal, the move waits while VeilCore puts records back first: said, not blocked, and Carry on finishes after', async () => {
    const registry = standIn();
    const { holder } = await holderWith(registry, 1);
    const h = await import('./hand-over');
    const started = await h.startHandOver();
    markBackedUp();
    h.confirmHandOver();
    registry.leaverMoves(OLD_HOLDER, 'ef'.repeat(32));
    registry.reverse(OLD_HOLDER, started.pending.to);
    registry.keepCopies(OLD_HOLDER, 1);
    // The app's own finish on opening: nothing changes but the note.
    expect(await h.finishIfMoved()).toBe(false);
    expect(h.pendingHandOver()).toMatchObject({ to: started.pending.to, keptCopies: true });
    expect(h.pendingHandOver()?.blocked).toBeUndefined();
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'keptCopies', count: 1 });
    expect(h.pendingHandOver()).toMatchObject({ keptCopies: true });
    expect(h.canStop(h.pendingHandOver())).toBe(false);
    expect(holder.holderKeyIfAny()).toBe(OLD_HOLDER);
    // A 503 says nothing about the copies: the note stays (twelfth review), on opening and on Carry on.
    registry.downFor(2);
    expect(await h.finishIfMoved()).toBe(false);
    expect(h.pendingHandOver()?.keptCopies).toBe(true);
    await expect(h.runHandOver()).rejects.toBeDefined();
    expect(h.pendingHandOver()?.keptCopies).toBe(true);
    // The operator puts the copy back. Everything was staged by the Carry on that met the 503, so
    // the app's own finish on opening now goes through, and the note goes with the change.
    registry.keepCopies(OLD_HOLDER, 0);
    expect(await h.finishIfMoved()).toBe(true);
    expect(holder.holderKeyIfAny()).toBe(started.pending.to);
    expect(h.pendingHandOver()).toBeUndefined();
  });

  it('the wait note clears only on an answer given after the registry’s kept-copies check (409 not-staged here)', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    const started = await h.startHandOver();
    markBackedUp();
    h.confirmHandOver();
    registry.leaverMoves(OLD_HOLDER, 'ef'.repeat(32));
    registry.reverse(OLD_HOLDER, started.pending.to);
    registry.keepCopies(OLD_HOLDER, 1);
    expect(await h.finishIfMoved()).toBe(false);
    expect(h.pendingHandOver()?.keptCopies).toBe(true);
    registry.downFor(1);
    expect(await h.finishIfMoved()).toBe(false);
    expect(h.pendingHandOver()?.keptCopies).toBe(true);
    registry.keepCopies(OLD_HOLDER, 0);
    // Nothing staged yet: 409 not-staged, which the registry answers only past that check.
    expect(await h.finishIfMoved()).toBe(false);
    expect(h.pendingHandOver()?.keptCopies).toBeUndefined();
  });

  it('the words for that, in every language, plain', async () => {
    const dicts = {
      en: (await import('../i18n/app/en')).appEn,
      de: (await import('../i18n/app/de')).appDe,
      es: (await import('../i18n/app/es')).appEs,
      fr: (await import('../i18n/app/fr')).appFr,
      ja: (await import('../i18n/app/ja')).appJa,
    };
    for (const [lang, d] of Object.entries(dicts)) {
      const said = (d as Record<string, string>)['app.handover.problem.keptCopies'];
      expect(said, lang).toBeTruthy();
      expect(said, lang).not.toMatch(/kept-copies|423|unrestored|copy|copie|Kopie|コピー/i);
      // Accurate (nothing promised), and someone whose key may be stolen is told to say so.
      expect(said, lang).not.toMatch(/Nothing is lost|nichts verloren|No se pierde|Rien n’est perdu|失われるもの/);
      expect(
        said.split(/[.。]/).find((x) => /\b(now|jetzt|ahora|maintenant)\b|今すぐ/.test(x)),
        lang,
      ).toMatch(/VeilCore/);
    }
  });

  it('started before the leaver moved, with a record waiting here: Carry on keeps the codes, and finishes after the reversal', async () => {
    const registry = standIn();
    const { holder } = await holderWith(registry, 1);
    const h = await import('./hand-over');
    // Step 1 done the usual way (nothing refused, nothing waiting), and the file checked.
    const p = h.beginHandOver();
    expect(p.blocked).toBeUndefined();
    markBackedUp();
    // The leaver moves the old key; then a record is made here, which can't be sent (410).
    registry.leaverMoves(OLD_HOLDER, 'ef'.repeat(32));
    local.set(
      'veilcore.outbox.v1',
      JSON.stringify({ [OLD_HOLDER]: { 'VEIL-NEW': { id: 'VEIL-NEW', strainName: 'made here' } } }),
    );
    // Carry on: said as changed elsewhere (not "waiting"), and kept on the change, so the page
    // shows the codes on every visit.
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'elsewhere' });
    expect(h.pendingHandOver()).toMatchObject({ from: OLD_HOLDER, to: p.to, blocked: 'elsewhere' });
    // VeilCore reverses, but holds for another key at first: said as held, still kept.
    registry.reverse(OLD_HOLDER, 'cd'.repeat(32));
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'onHold' });
    expect(h.pendingHandOver()?.blocked).toBe('onHold');
    // Pointed at this device's new key: Carry on finishes, and the record waiting here moves to
    // the new key, to be sent from there.
    registry.repoint(OLD_HOLDER, p.to);
    await h.runHandOver();
    expect(holder.holderKeyIfAny()).toBe(p.to);
    expect(h.pendingHandOver()).toBeUndefined();
    expect(registry.retired.get(OLD_HOLDER)).toBe(p.to);
    expect(JSON.parse(local.get('veilcore.outbox.v1')!)).toEqual({
      [p.to]: { 'VEIL-NEW': { id: 'VEIL-NEW', strainName: 'made here' } },
    });
  });

  it('records waiting here still wait while nothing is refused', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    h.beginHandOver();
    markBackedUp();
    local.set(
      'veilcore.outbox.v1',
      JSON.stringify({ [OLD_HOLDER]: { 'VEIL-NEW': { id: 'VEIL-NEW', strainName: 'x' } } }),
    );
    await expect(h.runHandOver()).rejects.toMatchObject({ words: 'waiting', count: 1 });
    expect(registry.retired.size).toBe(0);
    expect(h.pendingHandOver()?.blocked).toBeUndefined();
  });

  it('the new keys are kept until the change is done, refused or not (Carry on needs them)', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    registry.leaverMoves(OLD_HOLDER, 'ef'.repeat(32));
    const h = await import('./hand-over');
    const s = await h.startHandOver();
    markBackedUp();
    const kept = JSON.parse(local.get('veilcore.handover.v1')!) as Record<string, unknown>;
    expect(kept).toMatchObject({ to: s.pending.to, vault: s.pending.vault, blocked: 'elsewhere' });
  });

  it('Stop is offered only while nothing was sent and no codes shown', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    expect(h.canStop(undefined)).toBe(false);
    const p = h.beginHandOver();
    expect(h.canStop(p)).toBe(true);
    markBackedUp(false);
    expect(h.canStop(h.pendingHandOver())).toBe(true); // file checked, step 2 not confirmed
    h.confirmHandOver();
    expect(h.canStop(h.pendingHandOver())).toBe(false); // step 2 confirmed: things may have been sent
    expect(h.canStop({ ...p, blocked: 'elsewhere' })).toBe(false); // refused: codes shown
    expect(h.canStop({ ...p, blocked: 'onHold' })).toBe(false);
    // Stop removes the change and its new keys.
    h.cancelHandOver();
    expect(local.has('veilcore.handover.v1')).toBe(false);
  });

  it('Stop decides on what this browser keeps now: a stale tab can’t delete keys another tab confirmed', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    markBackedUp(false);
    // This tab read the change when it opened (Stop offered). Another tab then confirms step 2.
    const seenHere = h.pendingHandOver();
    expect(h.canStop(seenHere)).toBe(true);
    local.set(
      'veilcore.handover.v1',
      JSON.stringify({ ...JSON.parse(local.get('veilcore.handover.v1')!), confirmedAt: 5 }),
    );
    expect(h.stopHandOver()).toBe(false);
    expect(h.pendingHandOver()).toMatchObject({ to: p.to, vault: p.vault, confirmedAt: 5 });
    // Or another tab was refused (codes shown there).
    local.set('veilcore.handover.v1', JSON.stringify({ ...p, backedUpAt: 1, blocked: 'elsewhere' }));
    expect(h.stopHandOver()).toBe(false);
    expect(h.pendingHandOver()?.to).toBe(p.to);
    // Nothing changed elsewhere: Stop removes it.
    local.set('veilcore.handover.v1', JSON.stringify({ ...p, backedUpAt: 1 }));
    expect(h.stopHandOver()).toBe(true);
    expect(h.pendingHandOver()).toBeUndefined();
  });

  it('Stop and Carry on act only on the change the page shows: another tab started a different one', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    markBackedUp(false);
    const seenHere = h.pendingHandOver();
    expect(h.isShownChange(seenHere)).toBe(true);
    expect(h.isShownChange(undefined)).toBe(false);
    // Another tab stops it and starts another change, to another new key.
    const other = { ...p, to: 'b'.repeat(64), backedUpAt: 1 };
    local.set('veilcore.handover.v1', JSON.stringify(other));
    expect(h.isShownChange(seenHere)).toBe(false);
    // This tab's Stop leaves the other tab's change alone.
    expect(h.stopHandOver(seenHere)).toBe(false);
    expect(h.pendingHandOver()).toMatchObject({ to: other.to });
    // The tab showing it can stop it.
    expect(h.stopHandOver(h.pendingHandOver())).toBe(true);
    expect(h.pendingHandOver()).toBeUndefined();
    // Nothing kept: nothing is the shown change.
    expect(h.isShownChange(seenHere)).toBe(false);
  });

  it('finishing the change clears Home’s “on hold” notice without a reload', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    const held = await import('./key-changed');
    const p = h.beginHandOver();
    markBackedUp();
    registry.leaverMoves(OLD_HOLDER, 'ef'.repeat(32));
    registry.reverse(OLD_HOLDER, p.to);
    held.noteOnHold();
    expect(held.onHoldHere()).toBe(true);
    await h.runHandOver();
    expect(held.onHoldHere()).toBe(false);
  });

  it('an older server, or no keys: step 1 makes nothing', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    registry.olderRegistry();
    const h = await import('./hand-over');
    await expect(h.startHandOver()).rejects.toMatchObject({ words: 'unsupported' });
    expect(h.pendingHandOver()).toBeUndefined();
  });

  it('an older server that can’t change keys: said before anything is made or saved', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    await expect(h.checkServerCanMove()).resolves.toBeUndefined();
    registry.olderRegistry();
    await expect(h.checkServerCanMove()).rejects.toMatchObject({ words: 'unsupported' });
    expect(h.pendingHandOver()).toBeUndefined();
  });

  it('keys already handed over, or held: the check before saving says so', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    registry.leaverMoves(OLD_HOLDER, 'ef'.repeat(32));
    await expect(h.checkServerCanMove()).rejects.toMatchObject({ words: 'elsewhere' });
    registry.reverse(OLD_HOLDER, 'cd'.repeat(32));
    await expect(h.checkServerCanMove()).rejects.toMatchObject({
      words: 'onHold',
      until: '2026-12-07T12:00:00.000Z',
    });
  });

  it('stopping before the new file is checked forgets the new keys; nothing was sent', async () => {
    const registry = standIn();
    await holderWith(registry, 1);
    const h = await import('./hand-over');
    const p = h.beginHandOver();
    h.cancelHandOver();
    expect(h.pendingHandOver()).toBeUndefined();
    expect(h.beginHandOver().to).not.toBe(p.to);
    expect(registry.fetchImpl).not.toHaveBeenCalled();
  });
});
