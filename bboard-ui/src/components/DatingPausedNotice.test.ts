// The notice that dating on Midnight is paused: off unless a build turns it on, the same
// words in every language, and shown on the public pages and in the app when on.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { en } from '../i18n/en';
import { de } from '../i18n/de';
import { es } from '../i18n/es';
import { fr } from '../i18n/fr';
import { ja } from '../i18n/ja';
import { DATING_PAUSED } from '../config/network';
import { DatingPausedNotice, pausedNoticeKey } from './DatingPausedNotice';

const KEY = 'notice.datingPaused';

const render = async (on?: boolean, kind?: 'record' | 'action'): Promise<string> => {
  const { LanguageProvider } = await import('../i18n');
  vi.stubGlobal('window', {
    localStorage: { getItem: () => null, setItem: () => undefined },
    location: { search: '' },
  });
  try {
    return renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(DatingPausedNotice, { ...(on === undefined ? {} : { on }), ...(kind ? { kind } : {}) }),
      ),
    );
  } finally {
    vi.stubGlobal('window', undefined);
  }
};

afterEach(() => vi.unstubAllGlobals());

describe('the dating-paused notice', () => {
  it('is off by default: a build without VITE_DATING_PAUSED=true shows nothing', async () => {
    expect(DATING_PAUSED).toBe(false);
    expect(await render()).toBe('');
    expect(await render(false)).toBe('');
  });

  it('says exactly the agreed words when the build turns it on', () => {
    // A build with VITE_DATING_PAUSED=true picks these words for every screen and the header.
    expect(pausedNoticeKey('action', true)).toBe(KEY);
    expect(pausedNoticeKey('record', true)).toBe(KEY);
    expect(en[KEY]).toBe(
      "Dating on Midnight is paused for Midnight's network upgrade. Your records are saved and will be dated when it's back.",
    );
  });

  it('when a screen turns it on (Midnight out of reach), says so with role status', async () => {
    const html = await render(true);
    expect(html).toContain('role="status"');
    expect(html).toContain('data-dating-paused="midnight"');
  });

  it('exists in all five languages, each naming Midnight twice, as the English does', () => {
    for (const [lang, catalog] of Object.entries({ en, de, es, fr, ja })) {
      const text = (catalog as Record<string, string>)[KEY];
      expect(text, lang).toBeTypeOf('string');
      expect(text.match(/Midnight/g), lang).toHaveLength(2);
      if (lang !== 'en') expect(text, lang).not.toBe(en[KEY]);
    }
  });

  it('sits in the one header, which the public pages, the app and the check pages all have', () => {
    const at = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
    expect(at('./SiteHeader.tsx')).toContain('<DatingPausedNotice />');
    expect(at('./site/SiteShell.tsx')).toContain('<SiteHeader />');
    // The app's frame and the check pages' frame (App.tsx).
    expect(at('../App.tsx').match(/<SiteHeader\b/g)?.length).toBe(2);
  });
});

describe('the notice while dating on Midnight is paused', () => {
  const budget = JSON.parse(readFileSync(new URL('../../complexity-budget.json', import.meta.url), 'utf8')) as {
    jargon: { terms: Record<string, string[]> };
  };
  const KEYS = [
    'notice.midnightAway',
    'notice.midnightPaused',
    'notice.relayPaused',
    'm.status.page.paused',
    'm.status.page.pausedNote',
  ];

  it('says, for a record just saved, that nothing is lost; for an action, that nothing was sent', async () => {
    expect(pausedNoticeKey('record', false)).toBe('notice.midnightAway');
    expect(pausedNoticeKey('action', false)).toBe('notice.midnightPaused');
    // The build's pause keeps its own words.
    expect(pausedNoticeKey('record', true)).toBe('notice.datingPaused');
    expect(await render(true, 'record')).toContain(
      'Dating on Midnight is paused right now. Your record is saved and nothing is lost; its dates are added when dating resumes.',
    );
    expect(await render(true, 'action')).toContain(
      'Dating on Midnight is paused right now, so this is paused too. Nothing was sent and nothing is lost; you can do this once dating resumes.',
    );
    expect(await render(false, 'record')).toBe('');
  });

  it('picks the notice from the two readings: dating paused only on the fee service’s word', () => {
    // [kind, fee service paused, the words]: the relay alone (fee service ok or unknown) never
    // says dating is paused, on the sealed screen ('record') or any action screen ('action').
    const cases: ['record' | 'action', boolean, string][] = [
      ['record', true, 'notice.midnightAway'],
      ['action', true, 'notice.midnightPaused'],
      ['record', false, 'notice.relayPaused'],
      ['action', false, 'notice.relayPaused'],
    ];
    for (const [kind, fee, key] of cases) expect(pausedNoticeKey(kind, false, fee), `${kind} ${fee}`).toBe(key);
    // The build's pause keeps its own words either way.
    expect(pausedNoticeKey('record', true, false)).toBe('notice.datingPaused');
    expect(en['notice.relayPaused']).toBe(
      'Sending to Midnight from this page is paused right now. Nothing was sent and nothing is lost; you can try again shortly.',
    );
  });

  it('renders the relay-only words, marked as such', async () => {
    const { renderToStaticMarkup: r } = await import('react-dom/server');
    const { LanguageProvider } = await import('../i18n');
    vi.stubGlobal('window', {
      localStorage: { getItem: () => null, setItem: () => undefined },
      location: { search: '' },
    });
    try {
      const html = r(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(DatingPausedNotice, { on: true, kind: 'record', fee: false }),
        ),
      );
      expect(html).toContain('data-dating-paused="relay"');
      expect(html).toContain('Sending to Midnight from this page is paused right now.');
      expect(html).not.toContain('Dating on Midnight');
    } finally {
      vi.stubGlobal('window', undefined);
    }
  });

  it.each(['en', 'de', 'es', 'fr', 'ja'])(
    '%s: every sentence there, true whatever caused it: no jargon, no blame, no date it may not get, no date promised',
    (lang) => {
      const catalog = ({ en, de, es, fr, ja } as Record<string, Record<string, string>>)[lang];
      const terms = budget.jargon.terms[lang] ?? [];
      for (const k of KEYS) {
        const text = catalog[k];
        expect(text, `${lang} ${k}`).toBeTypeOf('string');
        if (k !== 'm.status.page.pausedNote') expect(text, `${lang} ${k}`).toMatch(/Midnight/);
        if (lang !== 'en') expect(text, `${lang} ${k}`).not.toBe((en as Record<string, string>)[k]);
        for (const t of terms) {
          const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(lang === 'ja' ? escaped : `(?<![\\p{L}\\p{N}])${escaped}`, 'iu');
          expect(re.test(text), `${lang} ${k}: ${t}`).toBe(false);
        }
        expect(text, `${lang} ${k}`).not.toMatch(/blockfrost/i);
        expect(text, `${lang} ${k}`).not.toMatch(/\d{4}|\b(January|February|December|Januar|enero|janvier)\b|[0-9]+月/);
        // The pause can be ours (the fee service's wallet, the provider's quota): never Midnight's
        // fault, and never a Bitcoin or timestamp date the record may not get meanwhile
        // (a batch is sealed only while the fee service is in step: docs/ops/outages.md).
        expect(text, `${lang} ${k}`).not.toMatch(
          /reach|erreichbar|conectar|injoignable|接続|Bitcoin|timestamp|Zeitstempel|sellado de tiempo|horodatage|タイムスタンプ/i,
        );
      }
    },
  );
});
