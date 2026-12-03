// A claim whose page was reloaded or killed while this device proved it (proof-underway.ts).
// "Nothing was sent" is said only for a page that died before the transaction went to the
// sponsor; one that died once sending began is handed to the unconfirmed-call watch; a claim
// still running (in this page or another tab) is never touched; and without Web Locks nothing
// is said at all, since nothing can be told for sure. Above all: a claim that went out is never
// reported as not sent, whatever the storage did at the switch to "sending".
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

const PREFIX = 'veilcore.proof-underway.v1.';

/** This browser's storage, shared by every page of the origin. `onSet` can refuse or change a write. */
const storage = () => {
  const m = new Map<string, string>();
  const hooks: { onSet?: (k: string, v: string) => string | undefined } = {};
  vi.stubGlobal('localStorage', {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const w = hooks.onSet ? hooks.onSet(k, v) : v;
      if (w !== undefined) m.set(k, w);
    },
    removeItem: (k: string) => void m.delete(k),
  });
  return { m, hooks };
};

/** Web Locks as the browser keeps them: held until let go, and gone with the page that held them. */
const locks = (opts: { grant?: boolean } = {}) => {
  const held = new Set<string>();
  const pending = new Set<string>();
  const asked: string[] = [];
  return {
    held,
    pending,
    asked,
    api: {
      request: (name: string, fn: () => Promise<void>) => {
        asked.push(name);
        if (opts.grant === false) {
          pending.add(name);
          return new Promise<void>(() => undefined);
        }
        held.add(name);
        return fn().then(() => void held.delete(name));
      },
      query: () =>
        Promise.resolve({
          held: [...held].map((name) => ({ name })),
          pending: [...pending].map((name) => ({ name })),
        }),
    },
    /** The page holding them was closed, reloaded or killed. */
    pageGone: () => {
      held.clear();
      pending.clear();
    },
  };
};

const flush = () => new Promise((r) => setTimeout(r, 0));
const meta = { contract: 'claims' as const, circuit: 'proveRange', about: ['VEIL-1'], address: 'ab'.repeat(32) };
const TX = '00'.repeat(33);
const sent = () => {
  const sentAt = Date.now();
  return { identifier: TX, sentAt, ttl: sentAt + 3600_000 };
};

/** The page is gone and a new one opens: same storage, fresh module memory, the old lock released. */
const nextPage = async (l: ReturnType<typeof locks>) => {
  l.pageGone();
  vi.resetModules();
  const fresh = await import('./proof-underway');
  const pending = await import('./pending-calls');
  await fresh.checkInterruptedProofs(l.api);
  return { fresh, pending };
};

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
    noteProofStarted(meta, l.api);
    await flush();
    const { fresh, pending } = await nextPage(l);
    expect(fresh.interruptedProofs()).toHaveLength(1);
    expect(fresh.interruptedProofs()[0]).toMatchObject({
      phase: 'proving',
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
    const note = noteProofStarted({ ...meta, receipt: { kind: 'claim', recordId: 'VEIL-1', claim: {} } }, l.api);
    const u = sent();
    note.sending(u);
    await flush();
    const { fresh, pending } = await nextPage(l);
    expect(fresh.interruptedProofs()).toHaveLength(0);
    expect(pending.pendingCalls()[TX]).toMatchObject({
      state: 'checking',
      contract: 'claims',
      about: ['VEIL-1'],
      address: 'ab'.repeat(32),
      ttl: u.ttl,
      receipt: { kind: 'claim', recordId: 'VEIL-1' },
    });
    // The button for that record stays off until Midnight answers.
    expect(pending.pendingAbout(['VEIL-1'], 'claims')).toBeDefined();
    expect(fresh.proofNotesForTests()).toHaveLength(0);
  });

  it('a claim still running in another tab (its lock held) is left alone', async () => {
    const l = locks();
    noteProofStarted(meta, l.api);
    await flush();
    vi.resetModules();
    const other = await import('./proof-underway');
    await other.checkInterruptedProofs(l.api);
    expect(other.interruptedProofs()).toHaveLength(0);
    expect(other.proofNotesForTests()[0]).toMatchObject({ phase: 'proving' });
  });

  it('a lock asked for but not granted yet counts as a page that is there', async () => {
    const l = locks({ grant: false });
    noteProofStarted(meta, l.api);
    vi.resetModules();
    const other = await import('./proof-underway');
    await other.checkInterruptedProofs(l.api);
    expect(other.interruptedProofs()).toHaveLength(0);
    expect(other.proofNotesForTests()[0]).toMatchObject({ phase: 'proving' });
  });

  it('the lock is asked for before the note is written', () => {
    const s = storage();
    const l = locks();
    const order: string[] = [];
    const request = l.api.request;
    l.api.request = (name, fn) => {
      order.push('lock');
      return request(name, fn);
    };
    s.hooks.onSet = (k, v) => {
      if (k.startsWith(PREFIX)) order.push('note');
      return v;
    };
    noteProofStarted(meta, l.api);
    expect(order).toEqual(['lock', 'note']);
  });

  it('a claim this page is running is never called interrupted', async () => {
    const l = locks();
    noteProofStarted(meta, l.api);
    l.pageGone(); // even if the lock were somehow not held
    await checkInterruptedProofs(l.api);
    expect(interruptedProofs()).toHaveLength(0);
  });

  it('without Web Locks no note is kept and nothing is said: it can’t be told for sure', async () => {
    const s = storage();
    const note = noteProofStarted(meta, null);
    note.sending(sent());
    expect([...s.m.keys()].filter((k) => k.startsWith(PREFIX))).toHaveLength(0);
    vi.resetModules();
    const fresh = await import('./proof-underway');
    await fresh.checkInterruptedProofs(null);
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
    const denied = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { length: 0, key: denied, getItem: denied, setItem: denied, removeItem: denied });
    const l = locks();
    const note = noteProofStarted(meta, l.api);
    note.sending(sent());
    await checkInterruptedProofs(l.api);
    expect(interruptedProofs()).toHaveLength(0);
    note.end();
  });

  it('a note a day old is dropped, whatever it says', async () => {
    const s = storage();
    const l = locks();
    noteProofStarted(meta, l.api, Date.now() - 25 * 3600_000);
    const { fresh } = await nextPage(l);
    expect(fresh.interruptedProofs()).toHaveLength(0);
    expect([...s.m.keys()].filter((k) => k.startsWith(PREFIX))).toHaveLength(0);
  });
});

describe('what is kept, and when', () => {
  it('while proving: which claim and records, never what to keep (it can hold the number)', () => {
    const s = storage();
    const l = locks();
    const receipt = { kind: 'claim' as const, recordId: 'VEIL-1', claim: { value: '90.271828' } };
    const note = noteProofStarted({ ...meta, receipt }, l.api);
    const key = [...s.m.keys()].find((k) => k.startsWith(PREFIX))!;
    const proving = JSON.parse(s.m.get(key)!) as Record<string, unknown>;
    expect(Object.keys(proving).sort()).toEqual([
      'about',
      'address',
      'circuit',
      'contract',
      'id',
      'phase',
      'startedAt',
    ]);
    expect(s.m.get(key)).not.toContain('90.271828');
    // Only once it is going out.
    note.sending(sent());
    expect(JSON.parse(s.m.get(key)!)).toMatchObject({ phase: 'sending', receipt });
  });

  it('each claim has its own key, so one tab’s write never replaces another’s note', () => {
    const s = storage();
    const l = locks();
    noteProofStarted(meta, l.api);
    noteProofStarted({ ...meta, about: ['VEIL-2'] }, l.api);
    expect([...s.m.keys()].filter((k) => k.startsWith(PREFIX))).toHaveLength(2);
  });
});

// The one thing that must never happen: a claim that went to the sponsor reported as "nothing was
// sent" (review of #289, B1). In each case the page dies after sending began.
describe('a sent claim is never reported as not sent', () => {
  it('storage full at the switch to "sending": the note is removed, and nothing is said', async () => {
    const s = storage();
    const l = locks();
    const note = noteProofStarted(meta, l.api);
    await flush();
    s.hooks.onSet = (k) => {
      if (k.startsWith(PREFIX)) throw new DOMException('full', 'QuotaExceededError');
      return undefined;
    };
    note.sending(sent());
    // No "proving" note survives the send.
    expect([...s.m.keys()].filter((k) => k.startsWith(PREFIX))).toHaveLength(0);
    s.hooks.onSet = undefined;
    const { fresh } = await nextPage(l);
    expect(fresh.interruptedProofs()).toHaveLength(0);
  });

  it('the page’s own note is missing at the switch: written anyway, and watched as unconfirmed', async () => {
    const s = storage();
    const l = locks();
    const note = noteProofStarted(meta, l.api);
    await flush();
    for (const k of [...s.m.keys()]) if (k.startsWith(PREFIX)) s.m.delete(k);
    note.sending(sent());
    const { fresh, pending } = await nextPage(l);
    expect(fresh.interruptedProofs()).toHaveLength(0);
    expect(pending.pendingCalls()[TX]).toMatchObject({ state: 'checking', about: ['VEIL-1'] });
  });

  it('no other page ever writes a claim’s note, so none can put "proving" back over "sending"', async () => {
    const s = storage();
    const l = locks();
    noteProofStarted(meta, l.api);
    await flush();
    const writes: string[] = [];
    s.hooks.onSet = (k, v) => {
      if (k.startsWith(PREFIX)) writes.push(k);
      return v;
    };
    // The page dies while proving; the next page finds it, says so, and is closed and reopened.
    const first = await nextPage(l);
    expect(first.fresh.interruptedProofs()).toHaveLength(1);
    const second = await nextPage(l);
    expect(second.fresh.interruptedProofs()).toHaveLength(1);
    second.fresh.dismissInterruptedProofs();
    expect(writes).toEqual([]);
    expect([...s.m.keys()].filter((k) => k.startsWith(PREFIX))).toHaveLength(0);
  });

  it('a refused lock: the note is taken back, so nothing is ever said about a page that may be alive', async () => {
    const s = storage();
    const l = locks();
    l.api.request = () => Promise.reject(new Error('refused'));
    const note = noteProofStarted(meta, l.api);
    await flush();
    expect([...s.m.keys()].filter((k) => k.startsWith(PREFIX))).toHaveLength(0);
    note.sending(sent());
    expect([...s.m.keys()].filter((k) => k.startsWith(PREFIX))).toHaveLength(0);
  });

  it('storage refuses the watch’s list on the next page: the note stays "sending", and the page after hands it on', async () => {
    const s = storage();
    const l = locks();
    const note = noteProofStarted({ ...meta, receipt: { kind: 'claim', recordId: 'VEIL-1', claim: {} } }, l.api);
    note.sending(sent());
    await flush();
    // The next page: an older call already on the watch's list, and storage too full for more.
    const older = { identifier: 'ef'.repeat(33), sentAt: Date.now(), ttl: Date.now() + 3600_000 };
    s.m.set(
      'veilcore.outbox-unconfirmed.v1',
      JSON.stringify({ [older.identifier]: { ...older, contract: 'claims', about: ['VEIL-9'], state: 'checking' } }),
    );
    s.hooks.onSet = (k, v) => {
      if (k === 'veilcore.outbox-unconfirmed.v1') throw new DOMException('full', 'QuotaExceededError');
      return v;
    };
    const first = await nextPage(l);
    // Never "nothing was sent"; held on this page; the note kept for the next one.
    expect(first.fresh.interruptedProofs()).toHaveLength(0);
    expect(first.pending.pendingAbout(['VEIL-1'], 'claims')?.identifier).toBe(TX);
    expect(first.fresh.proofNotesForTests()).toEqual([expect.objectContaining({ phase: 'sending' })]);
    expect(Object.keys(JSON.parse(s.m.get('veilcore.outbox-unconfirmed.v1')!) as object)).toEqual([older.identifier]);

    // Reloaded while storage is still full: the same again, nothing lost.
    const again = await nextPage(l);
    expect(again.fresh.interruptedProofs()).toHaveLength(0);
    expect(again.pending.pendingAbout(['VEIL-1'], 'claims')?.identifier).toBe(TX);
    expect(again.fresh.proofNotesForTests()).toHaveLength(1);

    // Room again: handed on for good, and the note goes.
    s.hooks.onSet = undefined;
    const last = await nextPage(l);
    expect(last.fresh.interruptedProofs()).toHaveLength(0);
    expect(last.fresh.proofNotesForTests()).toHaveLength(0);
    expect(Object.keys(JSON.parse(s.m.get('veilcore.outbox-unconfirmed.v1')!) as object).sort()).toEqual(
      [older.identifier, TX].sort(),
    );
    expect(last.pending.pendingCalls()[TX]).toMatchObject({ state: 'checking', receipt: { recordId: 'VEIL-1' } });
    // And the reload after that still holds it, from storage alone.
    const after = await nextPage(l);
    expect(after.pending.pendingAbout(['VEIL-1'], 'claims')?.identifier).toBe(TX);
    expect(after.fresh.interruptedProofs()).toHaveLength(0);
  });

  it('storage refuses the watch’s list with nothing stored before: still kept for the next page', async () => {
    const s = storage();
    const l = locks();
    noteProofStarted(meta, l.api).sending(sent());
    await flush();
    s.hooks.onSet = (k, v) => {
      if (k === 'veilcore.outbox-unconfirmed.v1') throw new DOMException('full', 'QuotaExceededError');
      return v;
    };
    const first = await nextPage(l);
    expect(first.pending.pendingAbout(['VEIL-1'], 'claims')?.identifier).toBe(TX);
    // This page's memory is gone on reload; the note is not.
    const again = await nextPage(l);
    expect(again.pending.pendingAbout(['VEIL-1'], 'claims')?.identifier).toBe(TX);
    expect(again.fresh.interruptedProofs()).toHaveLength(0);
  });

  it('already on the watch’s saved list: the note just goes', async () => {
    const s = storage();
    const l = locks();
    noteProofStarted(meta, l.api).sending(sent());
    await flush();
    const u = sent();
    s.m.set(
      'veilcore.outbox-unconfirmed.v1',
      JSON.stringify({ [TX]: { ...u, contract: 'claims', about: ['VEIL-1'], state: 'checking' } }),
    );
    const { fresh, pending } = await nextPage(l);
    expect(fresh.proofNotesForTests()).toHaveLength(0);
    expect(pending.pendingCalls()[TX]?.state).toBe('checking');
  });
});
