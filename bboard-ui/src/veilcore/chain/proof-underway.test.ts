// A claim whose page was reloaded or killed while this device proved it (proof-underway.ts).
// "Nothing was sent" is said only for a page that died before the transaction went to the
// sponsor; one that died once sending began is handed to the unconfirmed-call watch; a claim
// still running (in this page or another tab) is never touched; and without Web Locks nothing
// is said at all, since nothing can be told for sure.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkInterruptedProofs,
  dismissInterruptedProofs,
  interruptedProofs,
  noteProofStarted,
  proofNotesForTests,
  resetProofNotesForTests,
} from './proof-underway';
import { pendingCalls, resetPendingForTests } from './pending-calls';
import { storeUnconfirmedCalls } from '../outbox';

/** This browser's storage, shared by every page of the origin. */
const storage = () => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
  return m;
};

/** Web Locks as the browser keeps them: held until let go, and gone with the page that held them. */
const locks = () => {
  const held = new Map<string, () => void>();
  return {
    held,
    api: {
      request: (name: string, fn: () => Promise<void>) => {
        const run = fn();
        held.set(name, () => undefined);
        return run.then(() => void held.delete(name));
      },
      query: () => Promise.resolve({ held: [...held.keys()].map((name) => ({ name })) }),
    },
    /** The page holding them was closed, reloaded or killed. */
    pageGone: () => held.clear(),
  };
};

const flush = () => new Promise((r) => setTimeout(r, 0));
const meta = { contract: 'claims' as const, circuit: 'proveRange', about: ['VEIL-1'], address: 'ab'.repeat(32) };

beforeEach(() => {
  storage();
  resetProofNotesForTests();
  storeUnconfirmedCalls({});
  resetPendingForTests();
});
afterEach(() => {
  resetProofNotesForTests();
  storeUnconfirmedCalls({});
  resetPendingForTests();
  vi.unstubAllGlobals();
});

describe('a claim interrupted while proving', () => {
  it('a page reloaded mid-proof: interrupted, nothing handed on as sent', async () => {
    const l = locks();
    const m = storage();
    noteProofStarted(meta, l.api);
    await flush();
    const left = new Map(m);
    // A new page: same storage, fresh module memory, the old page's lock released.
    vi.resetModules();
    const fresh = await import('./proof-underway');
    const pending = await import('./pending-calls');
    l.pageGone();
    for (const [k, v] of left) m.set(k, v);
    await fresh.checkInterruptedProofs(l.api);
    expect(fresh.interruptedProofs()).toHaveLength(1);
    expect(fresh.interruptedProofs()[0]).toMatchObject({
      phase: 'interrupted',
      circuit: 'proveRange',
      about: ['VEIL-1'],
    });
    expect(Object.keys(pending.pendingCalls())).toHaveLength(0);
    fresh.dismissInterruptedProofs();
    expect(fresh.interruptedProofs()).toHaveLength(0);
    expect(fresh.proofNotesForTests()).toHaveLength(0);
  });

  it('died once sending had begun: never "nothing was sent"; watched as an unconfirmed call', async () => {
    const l = locks();
    const m = storage();
    const note = noteProofStarted({ ...meta, receipt: { kind: 'claim', recordId: 'VEIL-1', claim: {} } }, l.api);
    const sentAt = Date.now();
    note.sending({ identifier: '00'.repeat(33), sentAt, ttl: sentAt + 3600_000 });
    await flush();
    const left = new Map(m);
    vi.resetModules();
    const fresh = await import('./proof-underway');
    const pending = await import('./pending-calls');
    l.pageGone();
    for (const [k, v] of left) m.set(k, v);
    await fresh.checkInterruptedProofs(l.api);
    expect(fresh.interruptedProofs()).toHaveLength(0);
    const kept = pending.pendingCalls();
    expect(kept['00'.repeat(33)]).toMatchObject({
      state: 'checking',
      contract: 'claims',
      about: ['VEIL-1'],
      address: 'ab'.repeat(32),
      ttl: sentAt + 3600_000,
      receipt: { kind: 'claim', recordId: 'VEIL-1' },
    });
    // The button for that record stays off until Midnight answers.
    expect(pending.pendingAbout(['VEIL-1'], 'claims')).toBeDefined();
    expect(fresh.proofNotesForTests()).toHaveLength(0);
  });

  it('a claim still running in another tab (its lock held) is left alone', async () => {
    const l = locks();
    const m = storage();
    noteProofStarted(meta, l.api);
    await flush();
    const left = new Map(m);
    vi.resetModules();
    const other = await import('./proof-underway');
    for (const [k, v] of left) m.set(k, v);
    await other.checkInterruptedProofs(l.api);
    expect(other.interruptedProofs()).toHaveLength(0);
    expect(other.proofNotesForTests()[0]).toMatchObject({ phase: 'proving' });
  });

  it('a claim this page is running is never called interrupted', async () => {
    const l = locks();
    noteProofStarted(meta, l.api);
    l.pageGone(); // even if the lock were somehow not held
    await checkInterruptedProofs(l.api);
    expect(interruptedProofs()).toHaveLength(0);
  });

  it('without Web Locks nothing is said: it can’t be told for sure', async () => {
    const m = storage();
    noteProofStarted(meta, undefined);
    const left = new Map(m);
    vi.resetModules();
    const fresh = await import('./proof-underway');
    for (const [k, v] of left) m.set(k, v);
    await fresh.checkInterruptedProofs(undefined);
    expect(fresh.interruptedProofs()).toHaveLength(0);
  });

  it('a claim that ended (either way) leaves nothing behind, and lets go of its lock', async () => {
    const l = locks();
    const note = noteProofStarted(meta, l.api);
    await flush();
    expect(l.held.size).toBe(1);
    note.end();
    await flush();
    expect(proofNotesForTests()).toHaveLength(0);
    expect(l.held.size).toBe(0);
    note.end();
    dismissInterruptedProofs();
    expect(pendingCalls()).toEqual({});
  });

  it('no storage (private window): no note, no notice, nothing thrown', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    });
    const l = locks();
    const note = noteProofStarted(meta, l.api);
    await checkInterruptedProofs(l.api);
    expect(interruptedProofs()).toHaveLength(0);
    note.end();
  });
});
