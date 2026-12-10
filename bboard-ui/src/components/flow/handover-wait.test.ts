// The hand-over page says the move waits for VeilCore to put records back whenever it does, next to
// the codes too (eleventh review: the wait was hidden whenever the codes showed, which is the main
// case: the leaver changed the locks first, VeilCore reversed it, and a record couldn't go back).
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { randomBytes } from 'node:crypto';

const FROM = 'ab'.repeat(32);
const render = async (pending: Record<string, unknown>): Promise<string> => {
  const store = new Map<string, string>([
    ['veilcore.holder.v1', FROM],
    ['veilcore.handover.v1', JSON.stringify(pending)],
  ]);
  const local = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('window', { localStorage: local, location: { search: '', pathname: '/settings/hand-over' } });
  vi.resetModules();
  const { LanguageProvider } = await import('../../i18n');
  const { HandOverPage } = await import('./HandOverPage');
  const { MemoryRouter } = await import('react-router-dom');
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(LanguageProvider, null, React.createElement(HandOverPage)),
    ),
  );
};
const base = () => ({
  from: FROM,
  to: 'cd'.repeat(32),
  vault: randomBytes(32).toString('base64url'),
  startedAt: 1,
  backedUpAt: 2,
  confirmedAt: 3,
});

afterEach(() => vi.unstubAllGlobals());

describe('the wait while VeilCore puts records back', () => {
  it('is said when the codes show too (blocked on hold, and waiting)', async () => {
    const html = await render({ ...base(), blocked: 'onHold', keptCopies: true });
    expect(html).toContain('data-handover-wait');
    expect(html).toContain('VeilCore is first putting back or sorting out some of your records');
  });
  it('is said without the codes', async () => {
    expect(await render({ ...base(), keptCopies: true })).toContain('data-handover-wait');
  });
  it('isn’t said when there is nothing to wait for', async () => {
    expect(await render({ ...base(), blocked: 'onHold' })).not.toContain('data-handover-wait');
  });
});
