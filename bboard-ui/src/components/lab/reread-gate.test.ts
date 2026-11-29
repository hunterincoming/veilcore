// The gate on /lab/results after a save with no clear answer (reread-gate.ts).
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import { REREAD_TIMEOUT_MS, rereadGate } from './reread-gate';

afterEach(() => vi.useRealTimers());

describe('the re-read gate before signing again', () => {
  it('open until a save gets no clear answer; then it reads the set first', async () => {
    const read = vi.fn(() => Promise.resolve(true));
    const gate = rereadGate(read);
    expect(await gate.first()).toBe(true);
    expect(read).not.toHaveBeenCalled();
    gate.close();
    expect(gate.needed()).toBe(true);
    expect(await gate.first()).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
    expect(gate.needed()).toBe(false);
  });

  it('stays shut while the registry gives no answer, or the read fails', async () => {
    const gate = rereadGate(() => Promise.resolve(false));
    gate.close();
    expect(await gate.first()).toBe(false);
    expect(gate.needed()).toBe(true);
    const broken = rereadGate(() => Promise.reject(new Error('offline')));
    broken.close();
    expect(await broken.first()).toBe(false);
    expect(broken.needed()).toBe(true);
  });

  it('gives up on a read that takes about 15 seconds, so the page can say so; the next press reads again', async () => {
    vi.useFakeTimers();
    expect(REREAD_TIMEOUT_MS).toBe(15_000);
    let answer: (v: boolean) => void = () => undefined;
    const read = vi.fn(() => new Promise<boolean>((r) => (answer = r)));
    const gate = rereadGate(read);
    gate.close();
    const first = gate.first();
    await vi.advanceTimersByTimeAsync(REREAD_TIMEOUT_MS - 1);
    let settled = false;
    void first.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await first).toBe(false);
    // The slow read answers later: the gate stays shut until a press reads again.
    answer(true);
    await Promise.resolve();
    expect(gate.needed()).toBe(true);
    read.mockImplementation(() => Promise.resolve(true));
    expect(await gate.first()).toBe(true);
    expect(gate.needed()).toBe(false);
  });

  it('a read begun before a newer save with no answer does not open the gate', async () => {
    let answer: (v: boolean) => void = () => undefined;
    const gate = rereadGate(() => new Promise<boolean>((r) => (answer = r)));
    gate.close();
    const first = gate.first();
    gate.close();
    answer(true);
    expect(await first).toBe(false);
    expect(gate.needed()).toBe(true);
  });
});
