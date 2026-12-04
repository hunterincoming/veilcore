// What a phone sees around a claim (1 Dec 2026): while proving, to keep the page open and on
// screen (ProvingStatus); after a page that died mid-proof comes back, that the proof stopped,
// nothing was sent, and what to try (InterruptedProofNotice). Nothing of either on a screen at
// rest. In all five languages.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { makeTranslator, type Translator } from '../../i18n/translate';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const LANGS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
let current: Translator = makeTranslator('en', appEn);
vi.mock('../../i18n/app', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  useT: () => current,
}));

import { InterruptedProofNotice } from './InterruptedProofNotice';
import { ProvingStatus } from '../document/ProvingStatus';
import { checkInterruptedProofs, resetProofNotesForTests } from '../../veilcore/chain/proof-underway';

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

const stored = new Map<string, string>();
beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', {
    get length() {
      return stored.size;
    },
    key: (i: number) => [...stored.keys()][i] ?? null,
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
  });
  resetProofNotesForTests();
});
afterEach(() => {
  resetProofNotesForTests();
  vi.unstubAllGlobals();
  current = makeTranslator('en', appEn);
});

const note = () => ({
  id: 'n1',
  startedAt: Date.now(),
  contract: 'claims',
  circuit: 'proveValue',
  about: ['VEIL-1'],
  phase: 'proving',
});
/** Web Locks with the named locks held (a page still proving), or none (its page is gone). */
const locks = (held: string[] = []) => ({
  request: () => Promise.resolve(),
  query: () => Promise.resolve({ held: held.map((name) => ({ name })) }),
});

describe('the interrupted-proof notice', () => {
  it('shows nothing when no proof was interrupted (screens at rest are unchanged)', async () => {
    expect(renderToStaticMarkup(React.createElement(InterruptedProofNotice))).toBe('');
    // A proof still underway in another tab (its lock held) is not "interrupted".
    stored.set('veilcore.proof-underway.v1.n1', JSON.stringify(note()));
    await checkInterruptedProofs(locks(['veilcore-proof-n1']));
    expect(renderToStaticMarkup(React.createElement(InterruptedProofNotice))).toBe('');
  });

  for (const [lang, cat] of Object.entries(LANGS))
    it(`says it stopped, that nothing was sent, and what to try (${lang})`, async () => {
      current = makeTranslator(lang as never, cat);
      stored.set('veilcore.proof-underway.v1.n1', JSON.stringify(note()));
      await checkInterruptedProofs(locks());
      const html = renderToStaticMarkup(React.createElement(InterruptedProofNotice));
      expect(html).toContain('data-proof-interrupted="1"');
      expect(html).toContain(escape(current.t('app.chain.proofInterrupted')));
    });

  it('in English: nothing sent, nothing published, keep the screen on or use a computer', () => {
    const words = appEn['app.chain.proofInterrupted'];
    expect(words).toMatch(/Nothing was sent, and nothing was published/);
    expect(words).toMatch(/keep the page open and on screen/);
    expect(words).toMatch(/use a computer/);
  });
});

describe('while proving', () => {
  for (const [lang, cat] of Object.entries(LANGS))
    it(`says to keep the page open and on screen (${lang})`, () => {
      current = makeTranslator(lang as never, cat);
      const html = renderToStaticMarkup(React.createElement(ProvingStatus, { progress: 'Proving on your device…' }));
      expect(html).toContain('data-keep-on-screen');
      expect(html).toContain(escape(current.t('app.chain.keepOnScreen')));
      // The step in the visitor's language, not the chain code's English (progress-words.ts).
      expect(html).toContain(escape(current.t('app.chain.progress.proving')));
    });
});
