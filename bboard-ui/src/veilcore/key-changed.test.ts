// A browser still on keys that were handed over elsewhere (hand-over.ts): the registry's 410
// key-changed is said as that, in words every language has, and Home is told (key-changed.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stubWebLocks } from './fixtures/web-locks';

const local = new Map<string, string>();

beforeEach(() => {
  vi.resetModules();
  local.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
  });
  stubWebLocks();
  local.set('veilcore.holder.v1', 'ab'.repeat(32));
});

describe('keys changed on another device', () => {
  it('a load answered 410 key-changed says so, and Home hears it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ code: 'key-changed', error: 'this key was changed' }), {
            status: 410,
            headers: { 'content-type': 'application/json' },
          }),
        ),
      ),
    );
    const { keyChangedHere } = await import('./key-changed');
    const { apiStore } = await import('./api-store');
    const { enT } = await import('../i18n/translate');
    expect(keyChangedHere()).toBe(false);
    await expect(apiStore.load('veilcore.records.v1', (v: unknown): v is unknown => v !== undefined)).rejects.toThrow(
      enT.t('app.handover.keyChanged'),
    );
    expect(keyChangedHere()).toBe(true);
  });

  it('a load answered 423 on-hold says the records are held, and Home hears it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ code: 'on-hold', error: 'held' }), {
            status: 423,
            headers: { 'content-type': 'application/json' },
          }),
        ),
      ),
    );
    const { onHoldHere, keyChangedHere } = await import('./key-changed');
    const { apiStore } = await import('./api-store');
    const { enT } = await import('../i18n/translate');
    expect(onHoldHere()).toBe(false);
    await expect(apiStore.load('veilcore.records.v1', (v: unknown): v is unknown => v !== undefined)).rejects.toThrow(
      enT.t('app.handover.heldHome'),
    );
    expect(onHoldHere()).toBe(true);
    expect(keyChangedHere()).toBe(false);
  });

  it('any other refusal is not taken for it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 410 }))),
    );
    const { keyChangedHere } = await import('./key-changed');
    const { apiStore } = await import('./api-store');
    await expect(apiStore.load('veilcore.records.v1', (v: unknown): v is unknown => v !== undefined)).rejects.toThrow(
      'the registry answered 410',
    );
    expect(keyChangedHere()).toBe(false);
  });
});
