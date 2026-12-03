// The proving worker ended after a claim (prover.ts endProver), so a phone tab gets back the
// 0.4 to 1.6 GB its WebAssembly prover held: never in the middle of a call, and a fresh worker
// for the next one.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Msg = { id: number; op: string };

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage?: (ev: { data: unknown }) => void;
  onerror?: (e: { message: string }) => void;
  sent: Msg[] = [];
  terminated = false;
  constructor() {
    FakeWorker.made.push(this);
    setTimeout(() => this.onmessage?.({ data: { ready: true } }), 0);
  }
  postMessage(m: Msg) {
    this.sent.push(m);
  }
  terminate() {
    this.terminated = true;
  }
  answer(value: unknown) {
    const m = this.sent.shift();
    if (!m) throw new Error('nothing asked');
    this.onmessage?.({ data: { id: m.id, ok: true, value } });
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  FakeWorker.made = [];
  vi.resetModules();
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => vi.unstubAllGlobals());

describe('ending the prover after a claim', () => {
  it('ends the worker; the next call starts a fresh one', async () => {
    const p = await import('./prover');
    await p.proverReady(1000);
    expect(p.proverRunning()).toBe(true);
    p.endProver();
    expect(FakeWorker.made[0].terminated).toBe(true);
    expect(p.proverRunning()).toBe(false);
    // Nothing kept in the old worker is needed: the next call starts a new one and is answered.
    const pow = p.workerPow('aa', new Uint8Array([1]), 1);
    await flush();
    expect(FakeWorker.made).toHaveLength(2);
    FakeWorker.made[1].answer('nonce');
    await expect(pow).resolves.toBe('nonce');
  });

  it('never cuts a call short: asked to end mid-call, it ends once the call is answered', async () => {
    const p = await import('./prover');
    const pow = p.workerPow('aa', new Uint8Array([1]), 1);
    await flush();
    p.endProver();
    expect(FakeWorker.made[0].terminated).toBe(false);
    FakeWorker.made[0].answer('nonce');
    await expect(pow).resolves.toBe('nonce');
    expect(FakeWorker.made[0].terminated).toBe(true);
    expect(p.proverRunning()).toBe(false);
  });

  it('not while a call is waiting for the worker to start', async () => {
    const p = await import('./prover');
    const ready = p.proverReady(1000);
    p.endProver();
    expect(FakeWorker.made[0].terminated).toBe(false);
    await ready;
    expect(FakeWorker.made[0].terminated).toBe(true);
  });

  it('a new worker is not ended by an old request to end one that crashed', async () => {
    const p = await import('./prover');
    const pow = p.workerPow('aa', new Uint8Array([1]), 1);
    await flush();
    p.endProver(); // deferred: a call is waiting
    FakeWorker.made[0].onerror?.({ message: 'out of memory' });
    await expect(pow).rejects.toThrow(/out of memory/);
    const next = p.workerPow('bb', new Uint8Array([2]), 1);
    const after = p.workerPow('cc', new Uint8Array([3]), 1);
    await flush();
    FakeWorker.made[1].answer('one');
    await expect(next).resolves.toBe('one');
    // Still running for the call after it.
    expect(FakeWorker.made[1].terminated).toBe(false);
    FakeWorker.made[1].answer('two');
    await expect(after).resolves.toBe('two');
  });

  it('nothing running: harmless', async () => {
    const p = await import('./prover');
    expect(() => p.endProver()).not.toThrow();
    expect(FakeWorker.made).toHaveLength(0);
  });
});
