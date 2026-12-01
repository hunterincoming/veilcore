// A screen that runs its calls through useChainCall (every license, family, prove and pair screen),
// after a call about its records or licenses may still land (veilcore/chain/pending-calls.ts):
// held with its button off and the reason shown, even after a reload (the call is kept in this
// browser), and released once Midnight says it can't land. The call itself is refused meanwhile,
// with nothing sent.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button } from '@mui/material';
import { makeTranslator, type Translator } from '../../i18n/translate';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const LANGS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
type Lang = keyof typeof LANGS;
let current: Translator = makeTranslator('en', appEn);
vi.mock('../../i18n/app', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  useT: () => current,
}));

import { useChainCall } from './useChainCall';
import { ChainStatusLine } from './ChainStatusLine';
import {
  notePending,
  resetPendingForTests,
  resumePendingCalls,
  pendingCalls,
} from '../../veilcore/chain/pending-calls';
import { clockTime } from '../../veilcore/chain/unconfirmed';
import { storeUnconfirmedCalls } from '../../veilcore/outbox';
import { anchorOnChain } from '../../veilcore/chain/actions';
import { contractStateAfter, standIns } from '../../veilcore/chain/test-chain';

const TX = 'ab'.repeat(32);
const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

/** A screen as each useChainCall screen is built: its button off while busy, and its status line. */
const Screen: React.FC<{ about: readonly string[] }> = ({ about }) => {
  const call = useChainCall<unknown>({ paused: false, about });
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(Button, { disabled: call.busy, 'data-go': '' } as never, 'Go'),
    React.createElement(ChainStatusLine, {
      pending: call.pending,
      busy: call.busy,
      progress: call.progress,
      error: call.error,
    }),
  );
};

const render = async (lang: Lang, about: readonly string[]) => {
  current = makeTranslator(lang, LANGS[lang]);
  const { LanguageProvider } = await import('../../i18n');
  vi.stubGlobal('window', {
    localStorage: { getItem: () => null, setItem: () => undefined },
    location: { search: '', origin: 'https://test.veilcore.org' },
  });
  try {
    return renderToStaticMarkup(React.createElement(LanguageProvider, null, React.createElement(Screen, { about })));
  } finally {
    vi.unstubAllGlobals();
  }
};

const OFF = /data-go=""[^>]*disabled|disabled[^>]*data-go=""/;

beforeEach(() => {
  storeUnconfirmedCalls({});
  resetPendingForTests();
});
afterEach(() => {
  storeUnconfirmedCalls({});
  resetPendingForTests();
  vi.unstubAllGlobals();
});

describe('a useChainCall screen, held and released', () => {
  it('after a reload: button off with the reason, in every language; on again once Midnight says it can’t land', async () => {
    const ttl = Date.now() + 30 * 60_000;
    notePending({ identifier: TX, sentAt: Date.now(), ttl, contract: 'main', about: ['lic-1'] });
    // The reload: this page's memory is gone, what the browser kept isn't.
    resetPendingForTests();
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const html = await render(lang, ['lic-1']);
      expect(html, lang).toMatch(OFF);
      expect(html, lang).toContain(`data-pending-call="${TX}"`);
      const d = LANGS[lang] as Record<string, string>;
      expect(html, lang).toContain(
        escape(d['app.err.chain.stillPending'].replace('{tx}', TX).replace('{time}', clockTime(ttl, lang))),
      );
    }
    // Another license's screen isn't held.
    expect(await render('en', ['lic-2'])).not.toMatch(OFF);
    await resumePendingCalls(() => Promise.resolve({ landed: false, tipTime: ttl + 1 }), {
      sleep: () => Promise.resolve(),
    }).done;
    expect(pendingCalls()).toEqual({});
    const after = await render('en', ['lic-1']);
    expect(after).not.toMatch(OFF);
    expect(after).not.toContain('data-pending-call');
  });

  it('the call itself is refused while it may still land, with nothing sent', async () => {
    const ttl = Date.now() + 30 * 60_000;
    notePending({ identifier: TX, sentAt: Date.now(), ttl, contract: 'main', about: ['lic-1'] });
    const r = standIns(contractStateAfter());
    const posts: string[] = [];
    const inner = r.deps.fetch;
    const fetch = ((input: string, init?: RequestInit) => {
      if (String(input).includes('/sponsor')) posts.push(String(input));
      return inner(input, init);
    }) as typeof globalThis.fetch;
    const go = (about: readonly string[]) =>
      anchorOnChain(new Uint8Array(32).fill(0x5a), new Uint8Array(32).fill(0xa5), {
        deps: { ...r.deps, fetch },
        about,
        landingTimeoutMs: 50,
      });
    await expect(go(['lic-1'])).rejects.toThrow(
      /^Something sent from this browser may still reach Midnight \(transaction /,
    );
    expect(posts).toHaveLength(0);
    await expect(go(['lic-2'])).resolves.toMatchObject({ blockHeight: 42 });
  });
});
